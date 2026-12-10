// The rules of AGENTS.md that ESLint cannot see. Used by npm run check-rules and in CI.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { AUTH_LIBRARIES } from '../../eslint.toolbox.js';

/** The rules of eslint.toolbox.js. Turning them off is for the platform team only. */
const TOOLBOX_RULES = [
  'no-eval',
  'no-new-func',
  'no-restricted-imports',
  'no-restricted-globals',
  'no-restricted-properties',
  'no-restricted-syntax',
];

/** Files owned by the platform team (see .github/CODEOWNERS), which may turn a rule off. */
const MAY_DISABLE = new Set(['web/next.config.ts']);

const WRITE_METHODS = 'POST|PUT|PATCH|DELETE';
const SOURCE = /\.(ts|tsx|js|jsx|mjs|cjs)$/;
const SKIP = new Set(['node_modules', '.next', 'coverage', 'dist']);

/** Every file below a folder, as paths relative to the repo with forward slashes. */
function filesIn(root, folder) {
  const files = [];
  const walk = (relative) => {
    const full = path.join(root, relative);
    if (!existsSync(full)) {
      return;
    }
    for (const entry of readdirSync(full, { withFileTypes: true })) {
      const child = relative === '' ? entry.name : `${relative}/${entry.name}`;
      if (entry.isDirectory()) {
        if (!SKIP.has(entry.name)) {
          walk(child);
        }
      } else {
        files.push(child);
      }
    }
  };
  walk(folder);
  return files;
}

function matchesPattern(name, pattern) {
  return pattern.endsWith('*') ? name.startsWith(pattern.slice(0, -1)) : name === pattern;
}

function authDependencies(root, problems) {
  for (const file of ['package.json', 'web/package.json', 'api/package.json']) {
    const full = path.join(root, file);
    if (!existsSync(full)) {
      continue;
    }
    const json = JSON.parse(readFileSync(full, 'utf8'));
    const names = Object.keys({ ...json.dependencies, ...json.devDependencies });
    for (const name of names) {
      if (AUTH_LIBRARIES.some((pattern) => matchesPattern(name, pattern))) {
        problems.push(
          `${file}: ${name} är ett auth-bibliotek. Regel 1: ingen egen inloggning, gatewayen har redan loggat in användaren`,
        );
      }
    }
  }
}

function proxyCoversEverything(root, problems) {
  const proxy = path.join(root, 'web', 'proxy.ts');
  if (!existsSync(proxy)) {
    problems.push(
      'web/proxy.ts saknas. Utan den svarar appen utan att kontrollera gatewayens token',
    );
    return;
  }
  const text = readFileSync(proxy, 'utf8');
  if (!/toolboxMiddleware\(/.test(text)) {
    problems.push('web/proxy.ts: använder inte toolboxMiddleware() från SDK:t');
  }
  if (/export\s+const\s+config\b/.test(text)) {
    problems.push(
      'web/proxy.ts: har en matcher. Utan matcher kontrolleras alla sidor, API-routes och filer',
    );
  }
  if (existsSync(path.join(root, 'web', 'middleware.ts'))) {
    problems.push('web/middleware.ts: Next.js 16 använder proxy.ts. Ta bort middleware.ts');
  }
}

function writeRoutesNeedRole(root, problems) {
  const routes = filesIn(root, 'web/app').filter((file) => /\/route\.(ts|js)$/.test(file));
  for (const file of routes) {
    const text = readFileSync(path.join(root, file), 'utf8');
    const declared = new RegExp(`export\\s+(async\\s+)?function\\s+(${WRITE_METHODS})\\b`, 'g');
    const reexported = new RegExp(`export\\s*\\{[^}]*\\bas\\s+(${WRITE_METHODS})\\b`, 'g');
    const constant = new RegExp(`export\\s+const\\s+(${WRITE_METHODS})\\s*=\\s*([^\\n;]*)`, 'g');
    for (const match of [...text.matchAll(declared), ...text.matchAll(reexported)]) {
      const method = match[2] ?? match[1];
      problems.push(
        `${file}: ${method} måste vara export const ${method} = withRole(roll, ...). Regel 2: behörighet i backend`,
      );
    }
    for (const match of text.matchAll(constant)) {
      if (!/^withRole\s*\(/.test(match[2].trim())) {
        problems.push(
          `${file}: ${match[1]} kontrollerar ingen roll. Skriv export const ${match[1]} = withRole(roll, ...). Regel 2`,
        );
      }
    }
  }
}

/** The balanced (...) or {...} that starts at `start`, skipping strings, or undefined. */
function balanced(text, start) {
  const open = text[start];
  const close = open === '{' ? '}' : ')';
  let depth = 0;
  for (let index = start; index < text.length; index += 1) {
    const char = text[index];
    if (char === "'" || char === '"' || char === '`') {
      const end = text.indexOf(char, index + 1);
      if (end === -1) {
        return undefined;
      }
      index = end;
    } else if (char === open) {
      depth += 1;
    } else if (char === close) {
      depth -= 1;
      if (depth === 0) {
        return text.slice(start, index + 1);
      }
    }
  }
  return undefined;
}

const REQUIRES_ROLE = /preHandler\s*:\s*\[?\s*requires\s*\(/;

function apiChecksTokens(root, problems) {
  if (!existsSync(path.join(root, 'api', 'package.json'))) {
    return;
  }
  const sources = filesIn(root, 'api/src').filter((file) => /\.ts$/.test(file));
  const texts = sources.map((file) => readFileSync(path.join(root, file), 'utf8'));
  const hook = texts.some(
    (text) => /addHook\(\s*['"]onRequest['"]/.test(text) && /\.verifyRequest\s*\(/.test(text),
  );
  if (!hook) {
    problems.push(
      'api/src: ingen onRequest-hook som anropar toolbox.verifyRequest(). Utan den svarar API:t utan att kontrollera gatewayens token',
    );
  }

  for (const [index, file] of sources.entries()) {
    const text = texts[index];
    // routes.post('/path', { preHandler: requires(role) }, handler)
    for (const match of text.matchAll(/\.(post|put|patch|delete)\s*\(\s*['"`]\//g)) {
      const args = balanced(text, match.index + match[0].indexOf('('));
      if (args === undefined || !REQUIRES_ROLE.test(args)) {
        problems.push(
          `${file}: ${match[1]} kontrollerar ingen roll. Lägg till { preHandler: requires(roll) }. Regel 2: behörighet i backend`,
        );
      }
    }
    // routes.route({ method: 'POST', ... })
    for (const match of text.matchAll(/\.route\s*\(\s*\{/g)) {
      const options = balanced(text, match.index + match[0].length - 1) ?? '';
      const writes = /method\s*:[^,}]*['"](POST|PUT|PATCH|DELETE)['"]/i.exec(options);
      if (writes !== null && !REQUIRES_ROLE.test(options)) {
        problems.push(
          `${file}: route med ${writes[1]} kontrollerar ingen roll. Lägg till preHandler: requires(roll). Regel 2`,
        );
      }
    }
  }
}

function publicVariables(root, problems) {
  const files = [...filesIn(root, 'web'), ...filesIn(root, 'api')].filter(
    (file) => SOURCE.test(file) || /(^|\/)\.env/.test(file),
  );
  for (const file of files) {
    const text = readFileSync(path.join(root, file), 'utf8');
    for (const [name] of text.matchAll(/NEXT_PUBLIC_[A-Z0-9_]+/g)) {
      if (name !== 'NEXT_PUBLIC_BASE_PATH') {
        problems.push(
          `${file}: ${name} hamnar i webbläsaren. Regel 3: läs inställningar på servern i stället`,
        );
      }
    }
  }
}

function disabledRules(root, problems) {
  const files = [...filesIn(root, 'web'), ...filesIn(root, 'api')].filter((file) =>
    SOURCE.test(file),
  );
  for (const file of files) {
    if (MAY_DISABLE.has(file)) {
      continue;
    }
    const text = readFileSync(path.join(root, file), 'utf8');
    for (const match of text.matchAll(/eslint-disable(?:-next-line|-line)?([^\n*]*)/g)) {
      const listed = match[1].split('--')[0].trim();
      const rules = listed === '' ? [] : listed.split(/[\s,]+/);
      const forbidden =
        rules.length === 0 ? ['alla regler'] : rules.filter((rule) => TOOLBOX_RULES.includes(rule));
      if (forbidden.length > 0) {
        problems.push(
          `${file}: stänger av ${forbidden.join(', ')}. Reglerna i AGENTS.md får bara stängas av av plattformsteamet`,
        );
      }
    }
  }
}

function committedEnvFiles(root, problems) {
  let tracked;
  try {
    tracked = execFileSync('git', ['ls-files', '-z'], {
      cwd: root,
      encoding: 'utf8',
      stdio: 'pipe',
    });
  } catch {
    // Not a git repository, or no git: nothing is committed.
    return;
  }
  for (const file of tracked.split('\0')) {
    const name = file.split('/').pop() ?? '';
    if (/^\.env(\..+)?$/.test(name) && name !== '.env.example') {
      problems.push(`${file}: är incheckad. Regel 3: inga hemligheter i repot`);
    }
  }
}

/** Every broken rule, as a sentence. Never throws for a broken rule. */
export function checkRules(root) {
  const problems = [];
  authDependencies(root, problems);
  proxyCoversEverything(root, problems);
  writeRoutesNeedRole(root, problems);
  apiChecksTokens(root, problems);
  publicVariables(root, problems);
  disabledRules(root, problems);
  committedEnvFiles(root, problems);
  return problems;
}
