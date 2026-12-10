// Packs the Toolbox packages from a checkout of the toolbox repo into vendor/.
// Used until the packages are published to a registry. Run npm install afterwards.
//
//   npm run update-vendor -- ../toolbox
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, rmSync } from 'node:fs';
import path from 'node:path';

const PACKAGES = ['spec', 'sdk-node', 'gateway-core', 'toolbox-bar', 'toolbox-dev', 'conformance'];

const root = path.resolve(import.meta.dirname, '..');
const vendor = path.join(root, 'vendor');
const source = process.argv[2];

if (source === undefined || !existsSync(path.join(source, 'packages', 'spec', 'package.json'))) {
  console.error('Usage: npm run update-vendor -- <path to the toolbox repo>');
  process.exit(2);
}

const npmCli = process.env.npm_execpath;
if (npmCli === undefined) {
  console.error('Run this through npm: npm run update-vendor -- <path>');
  process.exit(2);
}

function npm(args, cwd) {
  execFileSync(process.execPath, [npmCli, ...args], { cwd, stdio: 'inherit' });
}

console.log(`Building the packages in ${source}`);
npm(['run', 'build'], source);

for (const file of readdirSync(vendor).filter((name) => name.endsWith('.tgz'))) {
  rmSync(path.join(vendor, file));
}
for (const name of PACKAGES) {
  npm(
    ['pack', '--workspace', `packages/${name}`, '--pack-destination', vendor, '--silent'],
    source,
  );
}

console.log('\nDone. Run npm install to use the new packages.');
