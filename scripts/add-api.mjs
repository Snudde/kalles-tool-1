// Adds a separate API to the app: copies templates/api-<variant> to api/, adds
// it to the workspaces and to the manifest's upstreams, and removes the
// Next.js routes below /api, which the gateway then sends to the API instead.
//
//   npm run add-api              a Fastify service in Node
//   npm run add-api -- --dotnet  .NET, when it comes (after the PoC)
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import * as prettier from 'prettier';
import { checkManifest } from './lib/manifest-check.mjs';

const USAGE = `Lägger till ett separat API i api/.

  npm run add-api              en Fastify-tjänst i Node
  npm run add-api -- --dotnet  .NET, efter PoC:en`;

let parsed;
try {
  parsed = parseArgs({
    options: {
      dotnet: { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
      // For the tests of this script.
      'no-install': { type: 'boolean', default: false },
      root: { type: 'string' },
    },
  });
} catch (error) {
  console.error(`${error instanceof Error ? error.message : String(error)}\n\n${USAGE}`);
  process.exit(1);
}
const options = parsed.values;
if (options.help) {
  console.log(USAGE);
  process.exit(0);
}

const root = path.resolve(options.root ?? path.join(import.meta.dirname, '..'));
const file = (...parts) => path.join(root, ...parts);

/** The Next.js routes the template has below /api, removed with the routes. */
const EXAMPLE_ROUTES = ['example', 'health'];
/** Files that only those routes use. */
const EXAMPLE_FILES = [
  'web/lib/notes-store.ts',
  'web/test/example-api.test.ts',
  'web/test/health.test.ts',
];

function fail(message) {
  console.error(message);
  process.exit(1);
}

function readJson(name) {
  return JSON.parse(readFileSync(file(name), 'utf8'));
}

async function writeJson(name, data) {
  const config = (await prettier.resolveConfig(file(name))) ?? {};
  const text = await prettier.format(JSON.stringify(data), { ...config, filepath: file(name) });
  writeFileSync(file(name), text);
}

const variant = options.dotnet ? 'dotnet' : 'node';
const template = file('templates', `api-${variant}`);

// Everything is checked before anything is changed.
if (!existsSync(template)) {
  fail(
    variant === 'dotnet'
      ? '.NET-varianten finns inte än. Den kommer efter PoC:en, i templates/api-dotnet/. Använd npm run add-api för Node.'
      : `${path.relative(root, template)} saknas.`,
  );
}
if (existsSync(file('api', 'package.json')) || existsSync(file('api', 'Api.csproj'))) {
  fail('Appen har redan ett API i api/. Inget har ändrats.');
}
const manifest = readJson('toolbox.json');
if (manifest.upstreams.api !== undefined) {
  fail('toolbox.json har redan upstreams.api, men api/ är tom. Rätta det för hand.');
}
const nextApi = file('web', 'app', 'api');
const ownRoutes = existsSync(nextApi)
  ? readdirSync(nextApi).filter((name) => !EXAMPLE_ROUTES.includes(name))
  : [];
if (ownRoutes.length > 0) {
  fail(
    [
      'web/app/api/ har egna routes:',
      ...ownRoutes.map((name) => `  web/app/api/${name}`),
      'Med ett separat API skickar gatewayen allt under /api till API:t, så de skulle aldrig nås.',
      'Flytta dem till API:t eller till en annan sökväg först. Inget har ändrats.',
    ].join('\n'),
  );
}

// The README of the empty api/ folder is replaced by the API's own.
rmSync(file('api'), { recursive: true, force: true });
cpSync(template, file('api'), { recursive: true });

const pkg = readJson('package.json');
await writeJson('package.json', { ...pkg, workspaces: [...new Set([...pkg.workspaces, 'api'])] });

// The address in production is not known yet. check-manifest reports the TODO.
await writeJson('toolbox.json', {
  ...manifest,
  upstreams: { ...manifest.upstreams, api: 'https://TODO' },
});

rmSync(nextApi, { recursive: true, force: true });
for (const name of EXAMPLE_FILES) {
  rmSync(file(name), { force: true });
}

console.log('API:t är tillagt i api/:');
console.log(
  '  - toolbox.json har upstreams.api. Gatewayen skickar /api/* dit, allt annat till web.',
);
console.log('  - web/app/api/ är borttagen. Sidorna anropar API:t med samma adresser som förut.');

if (!options['no-install']) {
  const npm = process.env.npm_execpath;
  const install =
    npm === undefined
      ? spawnSync('npm', ['install'], { cwd: root, stdio: 'inherit', shell: true })
      : spawnSync(process.execPath, [npm, 'install'], { cwd: root, stdio: 'inherit' });
  if (install.status !== 0) {
    fail('npm install misslyckades. Kör det igen när felet är rättat.');
  }
}

const { problems } = checkManifest(root);
for (const problem of problems) {
  console.error(`FEL  ${problem}`);
}
console.log('\nKör npm run dev och öppna appen som vanligt. API:t svarar på port 4000.');
process.exitCode = problems.length === 0 ? 0 : 1;
