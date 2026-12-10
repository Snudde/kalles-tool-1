// Checks the rules of AGENTS.md that ESLint cannot see. Runs in npm run check and in CI.
import path from 'node:path';
import { checkRules } from './lib/rules-check.mjs';

const root = path.resolve(import.meta.dirname, '..');
const problems = checkRules(root);

for (const problem of problems) {
  console.error(`FEL  ${problem}`);
}
if (problems.length > 0) {
  console.error('\nKoden bryter mot reglerna i AGENTS.md.');
  process.exitCode = 1;
} else {
  console.log('Koden följer reglerna i AGENTS.md som går att kontrollera här.');
}
