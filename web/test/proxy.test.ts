import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { USER_ROLE } from '../lib/manifest';
import { proxy } from '../proxy';
import { startTestGateway, type TestGateway } from './gateway';

// proxy.ts is what makes the app refuse everything that does not come from the gateway.
describe('proxy.ts', () => {
  let gateway: TestGateway;

  beforeAll(async () => {
    gateway = await startTestGateway();
  });

  afterAll(async () => {
    await gateway.close();
  });

  it.each(['', '/admin', '/api/example', '/api/health/x', '/_next/static/chunk.js'])(
    'answers 401 without a token on %j',
    async (path) => {
      expect((await proxy(gateway.request(path))).status).toBe(401);
    },
  );

  it('lets a request with a valid token through', async () => {
    const token = await gateway.token([USER_ROLE]);
    const response = await proxy(gateway.request('/admin', { token }));
    expect(response.headers.get('x-middleware-next')).toBe('1');
  });

  it('lets the healthcheck through without a token', async () => {
    const response = await proxy(gateway.request('/api/health'));
    expect(response.headers.get('x-middleware-next')).toBe('1');
  });
});
