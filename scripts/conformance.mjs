// Builds the app, starts it as in production and runs the Toolbox conformance
// test against it: the test plays the gateway and attacks the app with bad
// tokens, and loads the page in a browser behind the gateway's CSP.
//
//   npm run conformance
//   npm run conformance -- --no-build --junit reports/conformance.xml --browser chromium
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

const root = path.resolve(import.meta.dirname, '..');
const { values: options } = parseArgs({
  options: {
    'no-build': { type: 'boolean', default: false },
    junit: { type: 'string' },
    browser: { type: 'string' },
  },
});

// The conformance test runs its own gateway, which also serves the JWKS.
const GATEWAY = 'http://localhost:4455';
const WEB_PORT = '3101';
const API_PORT = '4101';
const appEnv = {
  ...process.env,
  NODE_ENV: 'production',
  TOOLBOX_ISSUER: GATEWAY,
  TOOLBOX_JWKS_URL: `${GATEWAY}/toolbox/.well-known/jwks.json`,
};

function bin(...parts) {
  const file = path.join(root, 'node_modules', ...parts);
  if (!existsSync(file)) {
    console.error(`Hittar inte ${path.relative(root, file)}. Kör npm install först.`);
    process.exit(2);
  }
  return file;
}

function run(args, cwd, env = process.env) {
  return spawnSync(process.execPath, args, { cwd, env, stdio: 'inherit' }).status ?? 2;
}

const hasApi = existsSync(path.join(root, 'api', 'package.json'));
const npmCli = process.env.npm_execpath;

if (!options['no-build']) {
  if (npmCli === undefined) {
    console.error('Kör skriptet med npm: npm run conformance');
    process.exit(2);
  }
  if (run([npmCli, 'run', 'build'], root) !== 0) {
    process.exit(2);
  }
}

const apps = [
  {
    name: 'web',
    args: [bin('next', 'dist', 'bin', 'next'), 'start', '--port', WEB_PORT],
    cwd: path.join(root, 'web'),
    env: appEnv,
  },
];
if (hasApi) {
  apps.push({
    name: 'api',
    args: ['dist/main.js'],
    cwd: path.join(root, 'api'),
    env: { ...appEnv, PORT: API_PORT, HOST: '127.0.0.1' },
  });
}

const children = apps.map(({ args, cwd, env }) => {
  const child = spawn(process.execPath, args, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] });
  // Shown only when the test fails: what the app said may explain why.
  child.output = '';
  for (const stream of [child.stdout, child.stderr]) {
    stream.on('data', (chunk) => {
      child.output = (child.output + chunk.toString()).slice(-4000);
    });
  }
  return child;
});

function stop() {
  for (const child of children) {
    if (child.exitCode === null && child.pid !== undefined) {
      if (process.platform === 'win32') {
        spawnSync('taskkill', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore' });
      } else {
        child.kill();
      }
    }
  }
}

let code = 2;
try {
  code = run(
    [
      bin('@foretag', 'toolbox-conformance', 'cli.js'),
      '--app',
      'toolbox.json',
      '--target',
      `http://localhost:${WEB_PORT}`,
      ...(hasApi ? ['--api-target', `http://localhost:${API_PORT}`] : []),
      '--wait',
      '60',
      ...(options.junit === undefined ? [] : ['--junit', options.junit]),
      ...(options.browser === undefined ? [] : ['--browser', options.browser]),
    ],
    root,
    // The test logs in test users and refuses to run with NODE_ENV=production.
    { ...process.env, NODE_ENV: 'test' },
  );
} finally {
  if (code !== 0) {
    for (const [index, child] of children.entries()) {
      if (child.output !== '') {
        console.log(`--- ${apps[index].name} ---\n${child.output}`);
      }
    }
  }
  stop();
}
process.exitCode = code;
