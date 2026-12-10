/**
 * The address of one of the app's own API routes, for fetch() in client
 * components. fetch() does not add the base path, unlike <Link>, so it is taken
 * from next.config.ts, which reads it from toolbox.json.
 */
export function apiUrl(path: `/${string}`): string {
  return `${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}${path}`;
}
