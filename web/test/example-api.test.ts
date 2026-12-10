import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { GET, POST } from '../app/api/example/route';
import { ADMIN_ROLE, USER_ROLE } from '../lib/manifest';
import { startTestGateway, type TestGateway } from './gateway';

// The role checks of the example API. Copy these when you add a route of your own.
describe('the example API', () => {
  let gateway: TestGateway;
  const context = { params: Promise.resolve({}) };

  beforeAll(async () => {
    gateway = await startTestGateway();
  });

  afterAll(async () => {
    await gateway.close();
  });

  describe('GET, for everyone with the user role', () => {
    it('answers 401 without a token', async () => {
      expect((await GET(gateway.request('/api/example'), context)).status).toBe(401);
    });

    it('answers 403 without the user role', async () => {
      const token = await gateway.token([]);
      expect((await GET(gateway.request('/api/example', { token }), context)).status).toBe(403);
    });

    it('lists the notes for a user', async () => {
      const token = await gateway.token([USER_ROLE]);
      const response = await GET(gateway.request('/api/example', { token }), context);
      expect(response.status).toBe(200);
      expect(await response.json()).toHaveProperty('notes');
    });
  });

  describe('POST, for admins only', () => {
    const body = { text: 'En anteckning' };

    it('answers 401 without a token', async () => {
      const request = gateway.request('/api/example', { method: 'POST', body });
      expect((await POST(request, context)).status).toBe(401);
    });

    it('answers 403 for a user without the admin role, and saves nothing', async () => {
      const token = await gateway.token([USER_ROLE]);
      const before = await notes(gateway);
      const request = gateway.request('/api/example', { method: 'POST', token, body });
      const response = await POST(request, context);
      expect(response.status).toBe(403);
      expect(await notes(gateway)).toEqual(before);
    });

    it('saves the note of an admin, with the name the gateway vouched for', async () => {
      const token = await gateway.token([USER_ROLE, ADMIN_ROLE]);
      const request = gateway.request('/api/example', { method: 'POST', token, body });
      const response = await POST(request, context);
      expect(response.status).toBe(201);
      expect(await response.json()).toMatchObject({
        note: { text: 'En anteckning', createdBy: 'Test Testsson' },
      });
    });

    it.each([{}, { text: '' }, { text: '   ' }, { text: 42 }, { text: 'x'.repeat(201) }])(
      'answers 400 for the body %j',
      async (invalid) => {
        const token = await gateway.token([USER_ROLE, ADMIN_ROLE]);
        const request = gateway.request('/api/example', { method: 'POST', token, body: invalid });
        expect((await POST(request, context)).status).toBe(400);
      },
    );
  });
});

async function notes(gateway: TestGateway): Promise<unknown> {
  const token = await gateway.token([USER_ROLE]);
  const response = await GET(gateway.request('/api/example', { token }), {
    params: Promise.resolve({}),
  });
  return response.json();
}
