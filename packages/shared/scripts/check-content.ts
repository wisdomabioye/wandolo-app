// Fails if this app would skip any entry of a built catalog. The app drops what
// it doesn't understand without saying so, so the content repo runs this before
// publishing, and a release runs it on the content it is about to ship.
//
//   pnpm --filter @wandolo/shared check:content <catalog.json>

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { parseCatalog } from '../src/schemas/catalog';

const LISTS = [
  'countries',
  'questions',
  'achievements',
  'paths',
  'credits',
  'collections',
  'themes',
] as const;

const file = process.argv[2];
if (!file) throw new Error('Usage: check:content <catalog.json>');

const raw = JSON.parse(readFileSync(path.resolve(file), 'utf8'));
const parsed = parseCatalog(raw, 'https://example.invalid');

const problems = LISTS.flatMap((list) => {
  const dropped = raw[list].length - parsed[list].length;
  return dropped ? [`${list}: ${dropped} of ${raw[list].length} would be skipped`] : [];
});

if (problems.length) {
  console.error(`The app can't read all of this content.\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.log(`The app reads all of ${parsed.contentVersion}.`);
