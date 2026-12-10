// Tests of npm run init, npm run add-api and npm run check-manifest. Run with: node --test scripts/
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { checkManifest } from './lib/manifest-check.mjs';

const root = path.resolve(import.meta.dirname, '..');
let copy;

/**
 * toolbox.json and toolbox.dev.json as the template delivers them. The tests use
 * these, not the app's own files, so they still pass after init and add-api.
 */
const TEMPLATE_FILES = {
  'toolbox.json': {
    $schema: './node_modules/@foretag/toolbox-spec/manifest.schema.json',
    id: 'min-app',
    name: 'Min app',
    tier: 'internal',
    basePath: '/apps/min-app',
    upstreams: { web: 'https://TODO' },
    owner: 'TODO@foretag.se',
    icon: 'app',
    roles: { 'tool.min-app.user': ['TODO-grupp'], 'tool.min-app.admin': ['TODO-grupp'] },
    delegatedScopes: [],
    widgets: [],
    healthcheck: '/api/health',
  },
  'toolbox.dev.json': {
    $schema: './node_modules/@foretag/toolbox-spec/toolbox.dev.schema.json',
    unsafeEval: true,
    conformance: {
      protectedRoutes: [
        { path: '/api/example', role: 'tool.min-app.user' },
        { path: '/admin', role: 'tool.min-app.admin' },
      ],
    },
    users: [
      { name: 'Ulla Användare', roles: ['tool.min-app.user'] },
      { name: 'Adam Admin', roles: ['tool.min-app.user', 'tool.min-app.admin'] },
    ],
  },
  'package.json': { name: 'toolbox-app', private: true, workspaces: ['web'] },
};

/** A copy of the files the scripts touch, so the tests never change the repo. */
beforeEach(() => {
  copy = mkdtempSync(path.join(tmpdir(), 'toolbox-template-'));
  for (const [name, data] of Object.entries(TEMPLATE_FILES)) {
    writeFileSync(path.join(copy, name), `${JSON.stringify(data, null, 2)}\n`);
  }
  cpSync(path.join(root, '.prettierrc.json'), path.join(copy, '.prettierrc.json'));
  mkdirSync(path.join(copy, 'web', 'app', 'api', 'health'), { recursive: true });
  writeFileSync(path.join(copy, 'web', 'app', 'api', 'health', 'route.ts'), '');
});

afterEach(() => {
  rmSync(copy, { recursive: true, force: true });
});

const read = (name) => JSON.parse(readFileSync(path.join(copy, name), 'utf8'));
const write = (name, data) => {
  writeFileSync(path.join(copy, name), JSON.stringify(data));
};

function init(...args) {
  return spawnSync(
    process.execPath,
    [path.join(root, 'scripts', 'init.mjs'), '--root', copy, ...args],
    {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );
}

const stillTheTemplate = (() => {
  const manifest = JSON.parse(readFileSync(path.join(root, 'toolbox.json'), 'utf8'));
  return manifest.id === 'min-app' && manifest.upstreams.api === undefined;
})();

it(
  'uses the files the template delivers',
  { skip: !stillTheTemplate && 'not the template' },
  () => {
    for (const name of ['toolbox.json', 'toolbox.dev.json']) {
      const actual = JSON.parse(readFileSync(path.join(root, name), 'utf8'));
      assert.deepEqual(actual, TEMPLATE_FILES[name], `${name} has changed: update TEMPLATE_FILES`);
    }
  },
);

describe('check-manifest', () => {
  it('accepts the template, and lists its TODO values', () => {
    const { problems, todos } = checkManifest(copy);
    assert.deepEqual(problems, []);
    assert.deepEqual(todos, [
      'upstreams.web',
      'owner',
      'roles.tool.min-app.user[0]',
      'roles.tool.min-app.admin[0]',
    ]);
  });

  it('fails on a base path that does not match the id', () => {
    write('toolbox.json', { ...read('toolbox.json'), basePath: '/apps/annan-app' });
    const { problems } = checkManifest(copy);
    assert.equal(problems.length, 1);
    assert.match(problems[0], /basePath.*\/apps\/min-app/);
  });

  it('fails on roles of another app', () => {
    const manifest = read('toolbox.json');
    write('toolbox.json', { ...manifest, roles: { 'tool.annan-app.user': ['g'] } });
    assert.match(checkManifest(copy).problems.join('\n'), /tool\.annan-app\.user/);
  });

  it('fails without the user role, which every user of the app has', () => {
    const manifest = read('toolbox.json');
    write('toolbox.json', { ...manifest, roles: { 'tool.min-app.admin': ['g'] } });
    assert.ok(
      checkManifest(copy).problems.includes(
        'toolbox.json roles: tool.min-app.user saknas. Alla som använder appen har den',
      ),
    );
  });

  it('fails on what the schema does not allow', () => {
    write('toolbox.json', { ...read('toolbox.json'), icon: 'rocket', extra: true });
    assert.ok(checkManifest(copy).problems.length >= 2);
  });

  it('fails on a healthcheck that no route answers', () => {
    write('toolbox.json', { ...read('toolbox.json'), healthcheck: '/api/status' });
    assert.match(checkManifest(copy).problems[0], /healthcheck/);
  });

  it('fails on test users with roles the manifest does not have', () => {
    write('toolbox.dev.json', { users: [{ name: 'X', roles: ['tool.min-app.superuser'] }] });
    assert.match(checkManifest(copy).problems[0], /toolbox\.dev\.json/);
  });

  it('only fails on TODO values with --strict', () => {
    const run = (...args) =>
      spawnSync(process.execPath, [path.join(root, 'scripts', 'check-manifest.mjs'), ...args], {
        cwd: root,
        encoding: 'utf8',
      });
    assert.equal(run().status, 0);
    assert.equal(run('--strict').status, 1);
  });
});

describe('init', () => {
  const answers = ['--id', 'lokalbokning', '--name', 'Lokalbokning', '--owner', 'anna@foretag.se'];

  it('fills in the manifest, the base path, the roles and the test users', () => {
    const result = init(...answers, '--icon', 'calendar');
    assert.equal(result.status, 0, result.stderr);

    const manifest = read('toolbox.json');
    assert.equal(manifest.id, 'lokalbokning');
    assert.equal(manifest.name, 'Lokalbokning');
    assert.equal(manifest.basePath, '/apps/lokalbokning');
    assert.equal(manifest.owner, 'anna@foretag.se');
    assert.equal(manifest.icon, 'calendar');
    assert.deepEqual(Object.keys(manifest.roles), [
      'tool.lokalbokning.user',
      'tool.lokalbokning.admin',
    ]);
    // The groups are left for the owner to fill in.
    assert.deepEqual(manifest.roles['tool.lokalbokning.user'], ['TODO-grupp']);

    const users = read('toolbox.dev.json').users;
    assert.deepEqual(users[1].roles, ['tool.lokalbokning.user', 'tool.lokalbokning.admin']);
    assert.deepEqual(
      read('toolbox.dev.json').conformance.protectedRoutes.map((route) => route.role),
      ['tool.lokalbokning.user', 'tool.lokalbokning.admin'],
    );
    assert.equal(read('package.json').name, 'lokalbokning');
    assert.deepEqual(checkManifest(copy).problems, []);
  });

  it('writes the files the way Prettier formats them', () => {
    assert.equal(init(...answers, '--icon', 'calendar').status, 0);
    execFileSync(
      process.execPath,
      [path.join(root, 'node_modules', 'prettier', 'bin', 'prettier.cjs'), '--check', '.'],
      { cwd: copy, stdio: 'pipe' },
    );
  });

  for (const [flag, value] of [
    ['--id', 'Min App'],
    ['--id', 'portal'],
    ['--id', '1app'],
    ['--owner', 'anna'],
    ['--icon', 'rocket'],
  ]) {
    it(`refuses ${flag} ${value} and changes nothing`, () => {
      const before = readFileSync(path.join(copy, 'toolbox.json'), 'utf8');
      const args = [...answers, '--icon', 'calendar'];
      args[args.indexOf(flag) + 1] = value;
      const result = init(...args);
      assert.equal(result.status, 1);
      assert.match(result.stderr, new RegExp(flag));
      assert.equal(readFileSync(path.join(copy, 'toolbox.json'), 'utf8'), before);
    });
  }
});

function addApi(...args) {
  return spawnSync(
    process.execPath,
    [path.join(root, 'scripts', 'add-api.mjs'), '--root', copy, '--no-install', ...args],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  );
}

describe('add-api', () => {
  const exists = (name) => existsSync(path.join(copy, name));

  beforeEach(() => {
    cpSync(path.join(root, 'templates'), path.join(copy, 'templates'), { recursive: true });
    mkdirSync(path.join(copy, 'web', 'app', 'api', 'example'), { recursive: true });
    mkdirSync(path.join(copy, 'web', 'lib'), { recursive: true });
    mkdirSync(path.join(copy, 'web', 'test'), { recursive: true });
    mkdirSync(path.join(copy, 'api'), { recursive: true });
    for (const name of [
      'web/app/api/example/route.ts',
      'web/lib/notes-store.ts',
      'web/test/example-api.test.ts',
      'web/test/health.test.ts',
      'web/test/proxy.test.ts',
      'api/README.md',
    ]) {
      writeFileSync(path.join(copy, name), '');
    }
  });

  it('copies the API in, and sends /api to it instead of to Next.js', () => {
    const result = addApi();
    assert.equal(result.status, 0, result.stderr);
    assert.ok(exists('api/src/app.ts') && exists('api/test/app.test.ts'));
    assert.match(readFileSync(path.join(copy, 'api', 'README.md'), 'utf8'), /Fastify/);
    assert.deepEqual(read('package.json').workspaces, ['web', 'api']);
    assert.equal(read('toolbox.json').upstreams.api, 'https://TODO');
    for (const gone of [
      'web/app/api',
      'web/lib/notes-store.ts',
      'web/test/example-api.test.ts',
      'web/test/health.test.ts',
    ]) {
      assert.equal(exists(gone), false, gone);
    }
    assert.ok(exists('web/test/proxy.test.ts'));
    assert.deepEqual(checkManifest(copy).problems, []);
  });

  it('refuses a second API', () => {
    assert.equal(addApi().status, 0);
    const result = addApi();
    assert.equal(result.status, 1);
    assert.match(result.stderr, /redan ett API/);
  });

  it('says that .NET comes later, and changes nothing', () => {
    const before = readFileSync(path.join(copy, 'toolbox.json'), 'utf8');
    const result = addApi('--dotnet');
    assert.equal(result.status, 1);
    assert.match(result.stderr, /efter PoC:en/);
    assert.equal(readFileSync(path.join(copy, 'toolbox.json'), 'utf8'), before);
  });

  it('refuses when Next.js has routes of its own below /api, which would never be reached', () => {
    mkdirSync(path.join(copy, 'web', 'app', 'api', 'orders'));
    const result = addApi();
    assert.equal(result.status, 1);
    assert.match(result.stderr, /web\/app\/api\/orders/);
    assert.ok(exists('web/app/api/example') && !exists('api/src'));
  });
});

describe('check-manifest with an API', () => {
  it('fails on upstreams.api without an API, and on Next.js routes below /api', () => {
    const manifest = read('toolbox.json');
    write('toolbox.json', { ...manifest, upstreams: { ...manifest.upstreams, api: 'https://x' } });
    const { problems } = checkManifest(copy);
    assert.equal(problems.length, 2);
    assert.match(problems[0], /npm run add-api/);
    assert.match(problems[1], /nås aldrig/);
  });
});
