// Each rule of AGENTS.md that can be checked must be caught by its check.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { ESLint } from 'eslint';
import tseslint from 'typescript-eslint';
import { toolboxRules } from '../eslint.toolbox.js';
import { checkRules } from './lib/rules-check.mjs';

const root = path.resolve(import.meta.dirname, '..');

describe('the lint rules of AGENTS.md', () => {
  const eslint = new ESLint({
    cwd: root,
    overrideConfigFile: true,
    overrideConfig: [
      {
        files: ['**/*.ts', '**/*.tsx'],
        languageOptions: {
          parser: tseslint.parser,
          parserOptions: { ecmaFeatures: { jsx: true } },
        },
      },
      toolboxRules,
    ],
  });

  async function rulesBrokenBy(code) {
    const [result] = await eslint.lintText(code, { filePath: 'web/app/example.tsx' });
    return result.messages.map(
      (message) => message.message.match(/regel \d/)?.[0] ?? message.ruleId,
    );
  }

  for (const [rule, code] of [
    ['regel 1', "import NextAuth from 'next-auth';"],
    ['regel 1', "import { PublicClientApplication } from '@azure/msal-browser';"],
    ['regel 1', "import jwt from 'jsonwebtoken';"],
    ['regel 4', 'const a = <div dangerouslySetInnerHTML={{ __html: text }} />;'],
    ['regel 4', 'const a = <div style={{ color: "red" }} />;'],
    ['regel 4', 'const a = <script>{"alert(1)"}</script>;'],
    ['regel 4', 'const a = <script src="https://cdn.example.com/lib.js" />;'],
    ['regel 4', 'const a = <link rel="stylesheet" href="//fonts.example.com/font.css" />;'],
    ['no-eval', 'eval("1 + 1");'],
    ['no-new-func', 'const f = new Function("return 1");'],
    ['regel 5', 'localStorage.setItem("token", value);'],
    ['regel 5', 'window.sessionStorage.getItem("x");'],
    ['regel 6', 'const a = <a href="/apps/min-app/admin">Admin</a>;'],
    ['regel 6', 'fetch(`/apps/${id}/api/example`);'],
    ['regel 6', 'fetch("https://toolbox.foretag.se/apps/min-app/api/example");'],
    ['regel 6', 'fetch(`https://${host}/api`);'],
  ]) {
    it(`catches ${rule}: ${code}`, async () => {
      assert.ok((await rulesBrokenBy(code)).includes(rule));
    });
  }

  for (const code of [
    "import { getUser, withRole } from '../lib/toolbox';",
    'const a = <script src="/toolbox/bar.v1.js" />;',
    'const a = <Link href="/admin">Admin</Link>;',
    'const a = <a href="https://intranat.foretag.se">Intranätet</a>;',
    "fetch(apiUrl('/api/example'));",
    'const a = <div className="text-red-700" />;',
  ]) {
    it(`lets the right way through: ${code}`, async () => {
      assert.deepEqual(await rulesBrokenBy(code), []);
    });
  }
});

describe('check-rules', () => {
  let copy;

  beforeEach(() => {
    copy = mkdtempSync(path.join(tmpdir(), 'toolbox-rules-'));
    for (const name of ['package.json', 'web/package.json', 'web/proxy.ts', 'web/next.config.ts']) {
      cpSync(path.join(root, name), path.join(copy, name), { recursive: true });
    }
    cpSync(path.join(root, 'web', 'app'), path.join(copy, 'web', 'app'), { recursive: true });
    cpSync(path.join(root, 'web', 'lib'), path.join(copy, 'web', 'lib'), { recursive: true });
  });

  afterEach(() => {
    rmSync(copy, { recursive: true, force: true });
  });

  const write = (file, text) => {
    mkdirSync(path.dirname(path.join(copy, file)), { recursive: true });
    writeFileSync(path.join(copy, file), text);
  };

  it('passes the template', () => {
    assert.deepEqual(checkRules(copy), []);
  });

  describe('with the separate API', () => {
    beforeEach(() => {
      cpSync(path.join(root, 'templates', 'api-node'), path.join(copy, 'api'), {
        recursive: true,
      });
    });

    const app = () => readFileSync(path.join(copy, 'api', 'src', 'app.ts'), 'utf8');

    it('passes the API of the template', () => {
      assert.deepEqual(checkRules(copy), []);
    });

    it('catches an API that does not check the token', () => {
      write('api/src/app.ts', app().replace('toolbox.verifyRequest(', 'Promise.resolve('));
      assert.match(checkRules(copy)[0], /verifyRequest/);
    });

    it('catches a route that writes without a role (rule 2)', () => {
      write(
        'api/src/app.ts',
        app().replace(
          "routes.post('/example', { preHandler: requires(ADMIN_ROLE) },",
          "routes.post('/example',",
        ),
      );
      assert.match(checkRules(copy)[0], /api\/src\/app\.ts: post kontrollerar ingen roll/);
    });

    it('catches a route() that writes without a role', () => {
      write(
        'api/src/orders.ts',
        "api.route({ method: 'DELETE', url: '/orders/:id', handler: () => ({}) });",
      );
      assert.match(checkRules(copy)[0], /route med DELETE/);
    });

    it('lets delete() on a Map through: only routes have a path', () => {
      write('api/src/cache.ts', "const cache = new Map();\ncache.delete('key');");
      assert.deepEqual(checkRules(copy), []);
    });
  });

  it('catches an auth library in package.json (rule 1)', () => {
    write(
      'web/package.json',
      JSON.stringify({ dependencies: { 'next-auth': '^5.0.0', '@clerk/nextjs': '^6.0.0' } }),
    );
    const problems = checkRules(copy);
    assert.equal(problems.length, 2);
    assert.match(problems[0], /next-auth/);
  });

  it('catches a missing proxy.ts', () => {
    rmSync(path.join(copy, 'web', 'proxy.ts'));
    assert.match(checkRules(copy)[0], /proxy\.ts saknas/);
  });

  it('catches a proxy.ts that does not use the SDK, or that only covers some paths', () => {
    write(
      'web/proxy.ts',
      "export function proxy() {}\nexport const config = { matcher: ['/admin'] };",
    );
    const problems = checkRules(copy);
    assert.ok(problems.some((problem) => problem.includes('toolboxMiddleware')));
    assert.ok(problems.some((problem) => problem.includes('matcher')));
  });

  for (const [what, code] of [
    ['a plain function', 'export async function POST(request) { return Response.json({}); }'],
    ['a constant without withRole', 'export const DELETE = async () => Response.json({});'],
    ['a re-export', 'const handler = () => Response.json({});\nexport { handler as PUT };'],
  ]) {
    it(`catches a route that writes without a role, as ${what} (rule 2)`, () => {
      write('web/app/api/orders/route.ts', code);
      assert.match(
        checkRules(copy).join('\n'),
        /api\/orders\/route\.ts.*Regel 2|regel 2|withRole/i,
      );
    });
  }

  it('lets a GET without withRole through: reading is for every user of the app', () => {
    write('web/app/api/open/route.ts', 'export function GET() { return Response.json({}); }');
    assert.deepEqual(checkRules(copy), []);
  });

  it('catches public environment variables (rule 3)', () => {
    write('web/app/key.ts', 'export const key = process.env.NEXT_PUBLIC_API_KEY;');
    write('web/.env.local', 'NEXT_PUBLIC_SECRET=abc');
    assert.equal(checkRules(copy).length, 2);
  });

  for (const comment of [
    '// eslint-disable-next-line no-restricted-syntax',
    '/* eslint-disable */',
    '// eslint-disable-line no-restricted-globals -- I need it',
  ]) {
    it(`catches a rule turned off: ${comment}`, () => {
      write('web/app/sneaky.tsx', `${comment}\nexport const a = 1;`);
      assert.match(checkRules(copy)[0], /stänger av/);
    });
  }

  it('lets other rules be turned off', () => {
    write(
      'web/app/fine.ts',
      '// eslint-disable-next-line @typescript-eslint/no-unused-vars\nconst a = 1;',
    );
    assert.deepEqual(checkRules(copy), []);
  });

  it('catches a committed .env file (rule 3)', () => {
    write('web/.env.production', 'DATABASE_PASSWORD=x');
    write('web/.env.example', 'TOOLBOX_ISSUER=http://localhost:3000');
    const git = (...args) => execFileSync('git', args, { cwd: copy, stdio: 'pipe' });
    git('init', '-q');
    git('add', '-f', 'web/.env.production', 'web/.env.example');
    const problems = checkRules(copy);
    assert.equal(problems.length, 1);
    assert.match(problems[0], /\.env\.production: är incheckad/);
  });
});
