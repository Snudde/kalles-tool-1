// Sets up the template for a new app: id, name, owner and icon in toolbox.json,
// the roles in toolbox.dev.json, and the base path that follows from the id.
//
//   npm run init
//   npm run init -- --id lokalbokning --name "Lokalbokning" --owner anna@foretag.se --icon calendar
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';
import { ICON_NAMES } from '@foretag/toolbox-spec';
import * as prettier from 'prettier';
import { checkManifest } from './lib/manifest-check.mjs';

const ID_PATTERN = /^[a-z][a-z0-9-]{1,40}$/;
const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Each answer: a check that returns an error message, or undefined when the value is fine. */
const FIELDS = [
  {
    key: 'id',
    question: 'Appens id (små bokstäver, siffror och bindestreck, t.ex. lokalbokning)',
    check: (value) =>
      !ID_PATTERN.test(value)
        ? 'Börja med en liten bokstav och använd bara a–z, 0–9 och bindestreck, 2–41 tecken.'
        : value === 'portal'
          ? '"portal" är reserverat för Toolbox startsida.'
          : undefined,
  },
  {
    key: 'name',
    question: 'Namn som visas i toppbaren och portalen',
    check: (value) =>
      value.length === 0 || value.length > 60 ? 'Skriv ett namn på 1–60 tecken.' : undefined,
  },
  {
    key: 'owner',
    question: 'Ägarens e-post (en person eller ett team)',
    check: (value) => (EMAIL_PATTERN.test(value) ? undefined : 'Skriv en e-postadress.'),
  },
  {
    key: 'icon',
    question: `Ikon (${ICON_NAMES.join(', ')})`,
    check: (value) =>
      ICON_NAMES.includes(value) ? undefined : `Välj en av: ${ICON_NAMES.join(', ')}.`,
  },
];

const USAGE = `Ger appen id, namn, ägare och ikon. Utan flaggor frågar skriptet efter dem.

  npm run init
  npm run init -- --id lokalbokning --name "Lokalbokning" --owner fastighet@foretag.se --icon calendar`;

let parsed;
try {
  parsed = parseArgs({
    options: {
      id: { type: 'string' },
      name: { type: 'string' },
      owner: { type: 'string' },
      icon: { type: 'string' },
      help: { type: 'boolean', short: 'h', default: false },
      // For the tests of this script.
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
const file = (name) => path.join(root, name);
const readJson = (name) => JSON.parse(readFileSync(file(name), 'utf8'));

async function writeJson(name, data) {
  const config = (await prettier.resolveConfig(file(name))) ?? {};
  const text = await prettier.format(JSON.stringify(data), { ...config, filepath: file(name) });
  writeFileSync(file(name), text);
}

async function ask(current) {
  const answers = {};
  const missing = FIELDS.filter((field) => options[field.key] === undefined);
  for (const field of FIELDS.filter((field) => options[field.key] !== undefined)) {
    const error = field.check(options[field.key].trim());
    if (error !== undefined) {
      throw new Error(`--${field.key}: ${error}`);
    }
    answers[field.key] = options[field.key].trim();
  }
  if (missing.length === 0) {
    return answers;
  }

  const prompt = createInterface({ input: process.stdin, terminal: false });
  // Read the lines one by one, so that none is lost when they arrive all at once.
  const lines = prompt[Symbol.asyncIterator]();
  const question = async (text) => {
    process.stdout.write(text);
    const line = await lines.next();
    if (line.done === true) {
      throw new Error('\nAvbrutet. Inget har ändrats.');
    }
    return line.value;
  };
  try {
    for (const field of missing) {
      const fallback = PLACEHOLDER_VALUES.has(current[field.key]) ? '' : current[field.key];
      for (;;) {
        const hint = fallback ? ` [${fallback}]` : '';
        const answer = (await question(`${field.question}${hint}: `)).trim() || fallback;
        const error = field.check(answer);
        if (error === undefined) {
          answers[field.key] = answer;
          break;
        }
        console.log(`  ${error}`);
      }
    }
  } finally {
    prompt.close();
  }
  return answers;
}

/** Values of the template itself, which are no good as defaults. */
const PLACEHOLDER_VALUES = new Set(['min-app', 'Min app', 'TODO@foretag.se']);

/** Renames the roles of the old id to the new one, and keeps their groups. */
function renameRole(role, oldId, newId) {
  const oldPrefix = `tool.${oldId}.`;
  return role.startsWith(oldPrefix) ? `tool.${newId}.${role.slice(oldPrefix.length)}` : role;
}

async function main() {
  const manifest = readJson('toolbox.json');
  const answers = await ask(manifest);
  const oldId = manifest.id;

  const roles = Object.fromEntries(
    Object.entries(manifest.roles).map(([role, groups]) => [
      renameRole(role, oldId, answers.id),
      groups,
    ]),
  );
  await writeJson('toolbox.json', {
    ...manifest,
    id: answers.id,
    name: answers.name,
    basePath: `/apps/${answers.id}`,
    owner: answers.owner,
    icon: answers.icon,
    roles,
  });

  const devConfig = readJson('toolbox.dev.json');
  const rename = (role) => renameRole(role, oldId, answers.id);
  await writeJson('toolbox.dev.json', {
    ...devConfig,
    ...(devConfig.users === undefined
      ? {}
      : { users: devConfig.users.map((user) => ({ ...user, roles: user.roles.map(rename) })) }),
    ...(devConfig.conformance?.protectedRoutes === undefined
      ? {}
      : {
          conformance: {
            ...devConfig.conformance,
            protectedRoutes: devConfig.conformance.protectedRoutes.map((route) => ({
              ...route,
              role: rename(route.role),
            })),
          },
        }),
  });

  const packageJson = readJson('package.json');
  await writeJson('package.json', { ...packageJson, name: answers.id });

  const { problems, todos } = checkManifest(root);
  if (problems.length > 0) {
    console.error(`\n${problems.join('\n')}`);
    process.exitCode = 1;
    return;
  }

  console.log(`\nKlart. Appen heter nu "${answers.name}" och nås på /apps/${answers.id}/.`);
  console.log('Kör npm run dev och öppna adressen som skrivs ut.');
  if (todos.length > 0) {
    console.log(`\nInför registreringen, inte nu: byt de här TODO-värdena i toolbox.json.`);
    for (const todo of todos) {
      console.log(`  ${todo}`);
    }
    console.log('Listorna med Entra-grupper får vara tomma. Se "Registrera appen" i README.');
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
