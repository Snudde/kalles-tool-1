import { createToolbox } from '@foretag/toolbox-sdk';
import { nextToolbox } from '@foretag/toolbox-sdk/next';
import { APP_ID, BASE_PATH } from './manifest';

function env(name: string): string {
  const value = process.env[name];
  if (value === undefined || value === '') {
    throw new Error(`${name} is not set`);
  }
  return value;
}

/**
 * The app's connection to Toolbox. Everything about who the user is comes from
 * here: `getUser()` in pages and route handlers, `withRole()` around route
 * handlers that need a role. Created on the first request, because the
 * environment variables are not there during `next build`.
 */
export const { toolboxMiddleware, getUser, getNonce, withRole } = nextToolbox(() =>
  createToolbox({
    appId: APP_ID,
    basePath: BASE_PATH,
    // Public address of the gateway: the issuer of the internal JWT.
    issuer: env('TOOLBOX_ISSUER'),
    // Where the app fetches the gateway's public keys.
    jwksUrl: env('TOOLBOX_JWKS_URL'),
  }),
);
