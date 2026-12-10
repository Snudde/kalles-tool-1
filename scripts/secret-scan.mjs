// Looks for secrets with gitleaks, in Docker, in the files git would commit:
// everything tracked or new, minus what .gitignore leaves out. CI scans the
// whole git history the same way.
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

/** gitleaks v8.30.1, pinned by digest. The same image as in .github/workflows/ci.yml. */
export const GITLEAKS_IMAGE =
  'ghcr.io/gitleaks/gitleaks@sha256:c00b6bd0aeb3071cbcb79009cb16a60dd9e0a7c60e2be9ab65d25e6bc8abbb7f';

const root = path.resolve(import.meta.dirname, '..');

if (spawnSync('docker', ['version'], { stdio: 'ignore' }).status !== 0) {
  console.warn('HOPPADES ÖVER: secret scanning kräver Docker, som inte körs. CI kör den ändå.');
  process.exit(0);
}

const files = execFileSync(
  'git',
  ['ls-files', '-z', '--cached', '--others', '--exclude-standard'],
  {
    cwd: root,
    encoding: 'utf8',
  },
)
  .split('\0')
  // The packed Toolbox packages are scanned in the toolbox repo.
  .filter((file) => file !== '' && !file.startsWith('vendor/'));

const copy = mkdtempSync(path.join(tmpdir(), 'toolbox-secret-scan-'));
try {
  for (const file of files) {
    mkdirSync(path.dirname(path.join(copy, file)), { recursive: true });
    copyFileSync(path.join(root, file), path.join(copy, file));
  }
  const result = spawnSync(
    'docker',
    [
      'run',
      '--rm',
      '--network',
      'none',
      '--volume',
      `${copy}:/scan:ro`,
      GITLEAKS_IMAGE,
      'dir',
      '/scan',
      '--redact',
      '--no-banner',
      '--exit-code',
      '1',
    ],
    { stdio: 'inherit' },
  );
  if (result.status === 0) {
    console.log(`Inga hemligheter i ${files.length} filer.`);
  }
  process.exitCode = result.status ?? 2;
} finally {
  rmSync(copy, { recursive: true, force: true });
}
