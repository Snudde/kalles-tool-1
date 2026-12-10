import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { NextConfig } from 'next';

/** Root of the repo, where toolbox.json and the shared node_modules live. */
const repoRoot = path.join(import.meta.dirname, '..');

/**
 * The base path comes from the manifest, so that it is written in one place.
 * The gateway serves the app under it and forwards the path unchanged.
 */
function basePathFromManifest(): string {
  const manifest = JSON.parse(readFileSync(path.join(repoRoot, 'toolbox.json'), 'utf8')) as {
    id?: unknown;
    basePath?: unknown;
  };
  // The one place that may spell out the form of the base path: it checks the manifest.
  // eslint-disable-next-line no-restricted-syntax
  if (typeof manifest.id !== 'string' || manifest.basePath !== `/apps/${manifest.id}`) {
    throw new Error('toolbox.json: basePath must be /apps/<id>. Run npm run init to set both.');
  }
  return manifest.basePath;
}

const basePath = basePathFromManifest();

const nextConfig: NextConfig = {
  basePath,
  // For fetch() in client components, which does not add the base path itself.
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
  output: 'standalone',
  outputFileTracingRoot: repoRoot,
  turbopack: { root: repoRoot },
  poweredByHeader: false,
  // The badge of `next dev` styles itself with inline styles, which the gateway's
  // CSP blocks, so it would show up unstyled. Errors still show in the browser.
  devIndicators: false,
  // The rules for AI tools are in AGENTS.md at the root of the repo, not in web/.
  agentRules: false,
  experimental: {
    agentUpgrade: false,
    // For forbidden(), which gives a page the status 403. See lib/roles.ts.
    authInterrupts: true,
  },
};

export default nextConfig;
