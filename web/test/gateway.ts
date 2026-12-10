import { randomUUID } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { exportJWK, generateKeyPair, SignJWT, type CryptoKey } from 'jose';
import { NextRequest } from 'next/server';
import { APP_ID, BASE_PATH } from '../lib/manifest';

/**
 * A stand-in for the gateway in tests: it signs internal JWTs exactly as the
 * gateway does and publishes its public key. The app under test validates the
 * tokens with the real SDK, so nothing about the security is mocked.
 */
export interface TestGateway {
  /** A token for this app, for a user with these roles. */
  token: (roles: readonly string[]) => Promise<string>;
  /** A request to a path below the base path, as the gateway forwards it. */
  request: (
    path: string,
    init?: { method?: string; token?: string; body?: unknown },
  ) => NextRequest;
  close: () => Promise<void>;
}

const ISSUER = 'http://localhost:3000';
const KID = 'test-key';

export async function startTestGateway(): Promise<TestGateway> {
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const jwk = { ...(await exportJWK(publicKey)), kid: KID, alg: 'RS256', use: 'sig' };

  const server: Server = createServer((_request, response) => {
    response.writeHead(200, { 'content-type': 'application/json' });
    response.end(JSON.stringify({ keys: [jwk] }));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;

  // Read by lib/toolbox.ts on the first request.
  process.env.TOOLBOX_ISSUER = ISSUER;
  process.env.TOOLBOX_JWKS_URL = `http://127.0.0.1:${port}/jwks.json`;

  return {
    token: (roles) => sign(privateKey, roles),
    request(path, init = {}) {
      const headers = new Headers({ 'x-toolbox-nonce': 'q83vEjRWeJCrze8SNFZ4kA==' });
      if (init.token !== undefined) {
        headers.set('authorization', `Bearer ${init.token}`);
      }
      if (init.body !== undefined) {
        headers.set('content-type', 'application/json');
      }
      return new NextRequest(`http://localhost:3001${BASE_PATH}${path}`, {
        method: init.method ?? 'GET',
        headers,
        body: init.body === undefined ? undefined : JSON.stringify(init.body),
      });
    },
    close: () =>
      new Promise((resolve) => {
        server.close(() => {
          resolve();
        });
      }),
  };
}

function sign(privateKey: CryptoKey, roles: readonly string[]): Promise<string> {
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
