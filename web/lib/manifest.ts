import manifest from '../../toolbox.json';

/** The app's id in the Toolbox registry, from toolbox.json. */
export const APP_ID = manifest.id;

/** The path the gateway serves the app on: `/apps/<id>`. */
export const BASE_PATH = manifest.basePath;

/** The healthcheck of the manifest, relative to the base path. */
export const HEALTHCHECK = manifest.healthcheck;

/** Everyone who may use the app has this role. The gateway lets no one else in. */
export const USER_ROLE = `tool.${APP_ID}.user`;

/** Needed for everything that changes shared data or settings. */
export const ADMIN_ROLE = `tool.${APP_ID}.admin`;
