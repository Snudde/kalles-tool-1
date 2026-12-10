import { randomUUID } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createToolbox } from '@foretag/toolbox-sdk';
import type { FastifyInstance } from 'fastify';
import { exportJWK, generateKeyPair, SignJWT, type CryptoKey } from 'jose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApi } from '../src/app.js';
import {
  ADMIN_ROLE,
  API_PREFIX,
  APP_ID,
  BASE_PATH,
  HEALTH_PATH,
  USER_ROLE,
} from '../src/manifest.js';

// The token checks of the API, with tokens signed as the gateway signs them.
// Nothing about the security is mocked. Copy these when you add a route.
const ISSUER = 'http://localhost:3000';
const KID = 'test-key';

describe('the API', () => {
  let privateKey: CryptoKey;
  let jwks: Server;
  let api: FastifyInstance;

  function token(roles: readonly string[]): Promise<string> {
    const oid = '00000000-0000-0000-0000-000000000001';
    return new SignJWT({ oid, name: 'Test Testsson', email: 'test@toolbox.test', roles })
      .setProtectedHeader({ alg: 'RS256', kid: KID, typ: 'JWT' })
      .setSubject(oid)
      .setIssuer(ISSUER)
      .setAudience(`toolbox:${APP_ID}`)
      .setIssuedAt()
      .setExpirationTime('5m')
      .setJti(randomUUID())
      .sign(privateKey);
  }

  async function call(
    method: 'GET' | 'POST',
    url: string,
    roles?: readonly string[],
    body?: Record<string, unknown>,
  ) {
    const headers: Record<string, string> = {};
    if (roles !== undefined) {
      headers.authorization = `Bearer ${await token(roles)}`;
    }
    return api.inject({ method, url, headers, ...(body === undefined ? {} : { payload: body }) });
  }

  beforeAll(async () => {
    const keys = await generateKeyPair('RS256');
    privateKey = keys.privateKey;
    const jwk = { ...(await exportJWK(keys.publicKey)), kid: KID, alg: 'RS256', use: 'sig' };
    jwks = createServer((_request, response) => {
      response.writeHead(200, { 'content-type': 'application/json' });
      response.end(JSON.stringify({ keys: [jwk] }));
    });
    await new Promise<void>((resolve) => jwks.listen(0, '127.0.0.1', resolve));
    const { port } = jwks.address() as AddressInfo;
    api = buildApi(
      createToolbox({
        appId: APP_ID,
        basePath: BASE_PATH,
        issuer: ISSUER,
        jwksUrl: `http://127.0.0.1:${port}/jwks.json`,
      }),
    );
  });

  afterAll(async () => {
    await api.close();
    await new Promise((resolve) => jwks.close(resolve));
  });

  it('answers the healthcheck without a token, with nothing but its status', async () => {
    const response = await call('GET', HEALTH_PATH);
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: 'ok' });
  });

  it.each([
    `${API_PREFIX}/example`,
    `${HEALTH_PATH}/x`,
    `${API_PREFIX}/does-not-exist`,
    '/somewhere-else',
  ])('answers 401 without a token on %s', async (path) => {
    expect((await call('GET', path)).statusCode).toBe(401);
  });

  it('answers 401 for a token that is not signed by the gateway', async () => {
    const response = await api.inject({
      url: `${API_PREFIX}/example`,
      headers: { authorization: 'Bearer forged.token.value' },
    });
    expect(response.statusCode).toBe(401);
  });

  it('answers 403 without the user role, and lists the notes with it', async () => {
    expect((await call('GET', `${API_PREFIX}/example`, [])).statusCode).toBe(403);
    const response = await call('GET', `${API_PREFIX}/example`, [USER_ROLE]);
    expect(response.statusCode).toBe(200);
    expect(response.json()).toHaveProperty('notes');
  });

  it('answers 403 to a POST without the admin role, and saves nothing', async () => {
    const response = await call('POST', `${API_PREFIX}/example`, [USER_ROLE], { text: 'Hej' });
    expect(response.statusCode).toBe(403);
    const list = await call('GET', `${API_PREFIX}/example`, [USER_ROLE]);
    expect(list.json<{ notes: unknown[] }>().notes).toHaveLength(0);
  });

  it('saves the note of an admin, with the name the gateway vouched for', async () => {
    const response = await call('POST', `${API_PREFIX}/example`, [USER_ROLE, ADMIN_ROLE], {
      text: 'Hej',
    });
    expect(response.statusCode).toBe(201);
    expect(response.json()).toMatchObject({ note: { text: 'Hej', createdBy: 'Test Testsson' } });
  });

  it.each([{}, { text: '' }, { text: 42 }, { text: 'x'.repeat(201) }])(
    'answers 400 for the body %j',
    async (body) => {
      const response = await call('POST', `${API_PREFIX}/example`, [USER_ROLE, ADMIN_ROLE], body);
      expect(response.statusCode).toBe(400);
    },
  );
});
