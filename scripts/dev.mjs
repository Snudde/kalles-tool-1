// Starts the app the way it runs in Toolbox, on your own machine:
// toolbox-dev (the local gateway with test users) on port 3000, Next.js on
// 3001, and the separate API on 4000 if the app has one.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { createInterface } from 'node:readline';

const root = path.resolve(import.meta.dirname, '..');

function readJson(file) {
  return JSON.parse(readFileSync(path.join(root, file), 'utf8'));
}

function bin(...parts) {
  const file = path.join(root, 'node_modules', ...parts);
  if (!existsSync(file)) {
    console.error(`Hittar inte ${path.relative(root, file)}. Kör npm install först.`);
    process.exit(1);
  }
  return file;
}

const manifest = readJson('toolbox.json');
const devConfig = existsSync(path.join(root, 'toolbox.dev.json'))
  ? readJson('toolbox.dev.json')
  : {};
const port = devConfig.port ?? 3000;
const gateway = `http://localhost:${port}`;

// Addresses, not secrets. The app trusts tokens signed by toolbox-dev, whose
// keys are created anew at every start.
const appEnv = {
  ...process.env,
  TOOLBOX_ISSUER: gateway,
  TOOLBOX_JWKS_URL: `${gateway}/toolbox/.well-known/jwks.json`,
};

/** Whether a program already listens on the port, on IPv4 or IPv6 loopback. */
function portInUse(port) {
  const tryHost = (host) =>
    new Promise((resolve) => {
      const server = net.createServer();
      // EADDRNOTAVAIL: the machine has no IPv6. Then nothing can use it either.
      server.once('error', (error) => {
        resolve(error.code === 'EADDRINUSE' || error.code === 'EACCES');
      });
      server.listen({ port, host, exclusive: true }, () => {
        server.close(() => {
          resolve(false);
        });
      });
    });
  return Promise.all(['127.0.0.1', '::1'].map(tryHost)).then((results) => results.some(Boolean));
}

const hasApi = existsSync(path.join(root, 'api', 'package.json'));

// A port in use makes the browser reach the wrong program, with odd errors.
// Better to stop here and say why.
if (await portInUse(port)) {
  console.error(
    [
      `Port ${port} är upptagen av ett annat program, kanske en annan Toolbox-stack.`,
      'Välj en annan port för toolbox-dev i toolbox.dev.json, till exempel:',
      '',
      '  "port": 3100,',
      '',
    ].join('\n'),
  );
  process.exit(1);
}
for (const [busy, owner] of [[3001, 'Next.js'], ...(hasApi ? [[4000, 'API:t']] : [])]) {
  if (await portInUse(busy)) {
    console.error(
      `Port ${busy} är upptagen. ${owner} i appen behöver den. Stoppa programmet som använder den, kanske en tidigare npm run dev.`,
    );
    process.exit(1);
  }
}

const processes = [
  {
    name: 'web',
    command: [bin('next', 'dist', 'bin', 'next'), 'dev', '--port', '3001'],
    cwd: path.join(root, 'web'),
    env: appEnv,
  },
];
if (hasApi) {
  processes.push({
    name: 'api',
    command: [bin('tsx', 'dist', 'cli.mjs'), 'watch', 'src/main.ts'],
    cwd: path.join(root, 'api'),
    env: { ...appEnv, PORT: '4000', HOST: '127.0.0.1' },
  });
}
processes.push({
  name: 'toolbox',
  command: [bin('@foretag', 'toolbox-dev', 'cli.js')],
  cwd: root,
  env: { ...process.env },
});

const children = [];
let stopping = false;

function stopAll(code) {
  if (stopping) {
    return;
  }
  stopping = true;
  for (const child of children) {
    if (child.exitCode === null && child.pid !== undefined) {
      if (process.platform === 'win32') {
        // Next.js starts processes of its own. Stop the whole tree.
        spawnSync('taskkill', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore' });
      } else {
        child.kill('SIGTERM');
      }
    }
  }
  process.exitCode = code;
}

for (const { name, command, cwd, env } of processes) {
  const child = spawn(process.execPath, command, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] });
  children.push(child);
  const label = `[${name}]`.padEnd(10);
  for (const stream of [child.stdout, child.stderr]) {
    createInterface({ input: stream }).on('line', (line) => {
      console.log(`${label}${line}`);
    });
  }
  child.on('exit', (code) => {
    if (!stopping) {
      console.log(`${label}stoppade (${code ?? 'signal'}). Stoppar resten.`);
      stopAll(code ?? 1);
    }
  });
}

process.on('SIGINT', () => {
  stopAll(0);
});
process.on('SIGTERM', () => {
  stopAll(0);
});

console.log(`\n  Öppna ${gateway}${manifest.basePath}/ och välj en testanvändare.\n`);
