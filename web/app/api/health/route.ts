export const dynamic = 'force-dynamic';

/**
 * The healthcheck of the manifest. It is the one path that answers without a
 * token, so it says nothing but its status: no version, no user, no addresses.
 */
export function GET(): Response {
  return Response.json({ status: 'ok' }, { headers: { 'cache-control': 'no-store' } });
}
