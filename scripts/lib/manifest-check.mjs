// Checks toolbox.json and toolbox.dev.json: against the schema of the Toolbox
// contract, and against what this template expects. Used by check-manifest and init.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { validateDevConfig, validateManifest } from '@foretag/toolbox-spec';

/** Values in the template that must be replaced before the app is registered. */
const PLACEHOLDER = /TODO/;

function readJson(root, file, problems) {
  const full = path.join(root, file);
  if (!existsSync(full)) {
    problems.push(`${file}: filen saknas`);
    return undefined;
  }
  try {
    return JSON.parse(readFileSync(full, 'utf8'));
  } catch {
    problems.push(`${file}: är inte giltig JSON`);
    return undefined;
  }
}

function placeholders(value, at = '') {
  if (typeof value === 'string') {
    return PLACEHOLDER.test(value) ? [at] : [];
  }
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => placeholders(item, `${at}[${index}]`));
  }
  if (typeof value === 'object' && value !== null) {
    return Object.entries(value).flatMap(([key, item]) =>
      placeholders(item, at === '' ? key : `${at}.${key}`),
    );
  }
  return [];
}

/**
 * Returns `problems`, which make the files unusable, and `todos`, the template
 * values that are still there. Never throws.
 */
export function checkManifest(root) {
  const problems = [];
  const data = readJson(root, 'toolbox.json', problems);
  if (data === undefined) {
    return { problems, todos: [] };
  }

  const result = validateManifest(data);
  if (!result.ok) {
    for (const issue of result.issues) {
      problems.push(`toolbox.json ${issue.path || '(dokumentet)'}: ${issue.message}`);
    }
    return { problems, todos: placeholders(data) };
  }

  const manifest = result.manifest;
  if (manifest.tier !== 'internal') {
    problems.push('toolbox.json tier: mallen bygger en app bakom gatewayen, alltså "internal"');
    return { problems, todos: placeholders(data) };
  }
  if (manifest.id === 'portal') {
    problems.push('toolbox.json id: "portal" är reserverat för Toolbox startsida');
  }
  // The schema of the contract already holds the base path to /apps/<id> and
  // the roles to tool.<id>.*. The template also needs the user role.
  const prefix = `tool.${manifest.id}.`;
  if (!(`${prefix}user` in manifest.roles)) {
    problems.push(`toolbox.json roles: ${prefix}user saknas. Alla som använder appen har den`);
  }
  if (manifest.upstreams.api === undefined) {
    // Without an API of its own, Next.js answers the healthcheck.
    const route = path.join(root, 'web', 'app', ...manifest.healthcheck.split('/'), 'route.ts');
    if (!existsSync(route)) {
      problems.push(
        `toolbox.json healthcheck: ${manifest.healthcheck} finns inte. Väntade ${path.relative(root, route)}`,
      );
    }
  } else {
    // The gateway sends everything below /api to the API.
    if (!['package.json', 'Api.csproj'].some((name) => existsSync(path.join(root, 'api', name)))) {
      problems.push(
        'toolbox.json upstreams.api: api/ har inget API. Lägg till det med npm run add-api',
      );
    }
    if (existsSync(path.join(root, 'web', 'app', 'api'))) {
      problems.push(
        'web/app/api/: nås aldrig, gatewayen skickar /api/* till API:t. Flytta routes dit',
      );
    }
  }

  if (existsSync(path.join(root, 'toolbox.dev.json'))) {
    const devConfig = readJson(root, 'toolbox.dev.json', problems);
    if (devConfig !== undefined) {
      const devResult = validateDevConfig(devConfig, manifest);
      if (!devResult.ok) {
        for (const issue of devResult.issues) {
          problems.push(`toolbox.dev.json ${issue.path || '(dokumentet)'}: ${issue.message}`);
        }
      }
    }
  }

  return { problems, todos: placeholders(data) };
}
