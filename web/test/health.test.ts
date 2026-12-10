import { describe, expect, it } from 'vitest';
import { GET as health } from '../app/api/health/route';

// npm run add-api removes this test with the route: the API answers the healthcheck then.
describe('the healthcheck', () => {
  it('says nothing but its status', async () => {
    const response = health();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: 'ok' });
  });
});
