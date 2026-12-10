import { readFileSync } from 'node:fs';

/** toolbox.json in the root of the repo. The same path from src/ and from dist/. */
const manifest = JSON.parse(
  readFileSync(new URL('../../toolbox.json', import.meta.url), 'utf8'),
) as { id: string; basePath: string; healthcheck: string };

/** The app's id in the Toolbox registry. */
export const APP_ID = manifest.id;

/** The path the gateway serves the app on: `/apps/<id>`. */
export const BASE_PATH = manifest.basePath;

/** Every path of this API starts with this. The gateway sends everything below it here. */
export const API_PREFIX = `${BASE_PATH}/api`;

/** The healthcheck of the manifest, as a full path. The only path without a token. */
export const HEALTH_PATH = `${BASE_PATH}${manifest.healthcheck}`;

/** The same role names as in the frontend. */
export const USER_ROLE = `tool.${APP_ID}.user`;
export const ADMIN_ROLE = `tool.${APP_ID}.admin`;
