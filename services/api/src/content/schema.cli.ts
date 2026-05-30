// `pnpm content:schema` — (re)generate content/countries/_schema.json from the
// Zod authoring contract. Run after changing CountryContentSchema. Process
// shim; logic lives in ./schema.ts (excluded from coverage).

import { promises as fs } from 'node:fs';
import path from 'node:path';
import { runCli } from '../cli.js';
import { serializeCountryJsonSchema } from './schema.js';

const OUT = path.resolve(process.cwd(), 'content', 'countries', '_schema.json');

async function main(): Promise<void> {
  await fs.mkdir(path.dirname(OUT), { recursive: true });
  await fs.writeFile(OUT, serializeCountryJsonSchema(), 'utf8');
  console.log(`[content:schema] wrote ${path.relative(process.cwd(), OUT)}`);
}

runCli(import.meta.url, 'content:schema', main);
