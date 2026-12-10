// Checks toolbox.json and toolbox.dev.json.
//
//   npm run check-manifest              fails on errors, warns about TODO values
//   npm run check-manifest -- --strict  fails on TODO values too: use before registering
import path from 'node:path';
import { checkManifest } from './lib/manifest-check.mjs';

const root = path.resolve(import.meta.dirname, '..');
const strict = process.argv.includes('--strict');
const { problems, todos } = checkManifest(root);

for (const problem of problems) {
  console.error(`FEL      ${problem}`);
}
for (const todo of todos) {
  console.log(
    `${strict ? 'FEL ' : 'VARNING'}  toolbox.json ${todo}: fyll i värdet i stället för TODO`,
  );
}

if (problems.length > 0 || (strict && todos.length > 0)) {
  console.error('\ntoolbox.json går inte att registrera ännu.');
  process.exitCode = 1;
} else if (todos.length > 0) {
  console.log(
    '\ntoolbox.json är giltig, men har kvar TODO-värden. Fyll i dem innan appen registreras.',
  );
} else {
  console.log('toolbox.json och toolbox.dev.json är giltiga.');
}
