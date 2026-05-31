// `pnpm content:images [CODE...|all]` — E-09 author tool.
//
// Uploads curated images to R2 for the given country YAMLs. Workflow:
//   1. Curate images into `content/_images/<key>`, mirroring the key-based image
//      fields in each YAML — e.g. `heroImageUrl: countries/ng/hero.jpg` maps to
//      the file `content/_images/countries/ng/hero.jpg`.
//   2. Set R2_ACCOUNT_ID / R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY / R2_BUCKET /
//      R2_PUBLIC_URL in `services/api/.env`.
//   3. `pnpm content:images NG`   (or `all`)
//
// Logic lives in ./images/run.ts + ./images/r2.ts; this is the process + fs shim
// (excluded from coverage by the `*.cli.ts` glob, like the seed/content CLIs).

import { promises as fs } from 'node:fs';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';
import { CountryContentSchema, type CountryContent } from '@wandolo/shared';
import { runCli } from '../cli.js';
import { putObject, requireR2 } from './images/r2.js';
import { uploadCountryImages } from './images/run.js';

const COUNTRIES_DIR = path.resolve(process.cwd(), 'content/countries');
const STAGING_DIR = path.resolve(process.cwd(), 'content/_images');

async function loadCountry(file: string): Promise<CountryContent> {
  const raw = await fs.readFile(path.join(COUNTRIES_DIR, file), 'utf8');
  return CountryContentSchema.parse(parseYaml(raw));
}

/** `all` (or no args) → every authored country; otherwise the named codes. */
async function resolveFiles(args: string[]): Promise<string[]> {
  const all = (await fs.readdir(COUNTRIES_DIR))
    .filter((f) => f.endsWith('.yaml') && !f.startsWith('_'))
    .sort();
  if (args.length === 0 || args.includes('all')) return all;
  const wanted = new Set(args.map((c) => `${c.toUpperCase()}.yaml`));
  return all.filter((f) => wanted.has(f));
}

async function main(): Promise<void> {
  const r2 = requireR2();
  const args = process.argv.slice(2).filter((a) => !a.startsWith('-'));
  const files = await resolveFiles(args);
  if (files.length === 0) {
    console.log('[content:images] no matching country files');
    return;
  }

  const uploader = (key: string, body: Uint8Array, contentType: string) =>
    putObject(r2, key, body, contentType);

  let totalUploaded = 0;
  const allMissing: string[] = [];
  for (const file of files) {
    const country = await loadCountry(file);
    const { uploaded, missingLocal } = await uploadCountryImages({
      country,
      stagingDir: STAGING_DIR,
      uploader,
    });
    totalUploaded += uploaded.length;
    allMissing.push(...missingLocal);
    console.log(
      `[content:images] ${file}: uploaded ${uploaded.length}, missing-local ${missingLocal.length}`,
    );
  }

  console.log(`[content:images] done — ${totalUploaded} object(s) uploaded → ${r2.publicBase}`);
  if (allMissing.length > 0) {
    console.log('[content:images] MISSING local files (stage them under content/_images/):');
    for (const key of allMissing) console.log(`  - ${key}`);
  }
}

runCli(import.meta.url, 'content:images', main);
