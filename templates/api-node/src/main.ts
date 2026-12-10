import { createToolbox } from '@foretag/toolbox-sdk';
import { buildApi } from './app.js';
import { APP_ID, BASE_PATH } from './manifest.js';

function env(name: string): string {
  const value = process.env[name];
  if (value === undefined || value === '') {
    throw new Error(`${name} is not set`);
  }
  return value;
}

function start(): void {
  const toolbox = createToolbox({
    appId: APP_ID,
    basePath: BASE_PATH,
    // Public address of the gateway: the issuer of the internal JWT.
    issuer: env('TOOLBOX_ISSUER'),
    // Where the API fetches the gateway's public keys.
    jwksUrl: env('TOOLBOX_JWKS_URL'),
  });
  const api = buildApi(toolbox);
  const port = Number(process.env.PORT ?? 4000);
  // Every interface, as in a container. The token check is what keeps others out.
  const host = process.env.HOST ?? '0.0.0.0';

  for (const signal of ['SIGTERM', 'SIGINT'] as const) {
    process.once(signal, () => {
      void api.close().finally(() => process.exit(0));
    });
  }

  api.listen({ host, port }).then(
    () => {
      console.log(`API listening on ${host}:${port}`);
    },
    (error: unknown) => {
      console.error('API failed to start', error);
      process.exit(1);
    },
  );
}

try {
  start();
} catch (error) {
  console.error(`API refused to start: ${error instanceof Error ? error.message : ''}`);
  process.exit(1);
}
