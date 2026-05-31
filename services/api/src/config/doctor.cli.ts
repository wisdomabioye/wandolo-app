// `pnpm doctor:env` — diff this package's `.env` against `.env.example` to
// catch the OTHER drift direction (dev forgot to copy a newly-added key
// from example to their local .env). Exits non-zero on drift so it can run
// as a pre-dev / pre-commit check. Silently OK when `.env` doesn't exist
// (just-cloned repo).
//
// Process shim; logic lives in @wandolo/shared/env (excluded from coverage).

import { promises as fs } from 'node:fs';
import path from 'node:path';
import { diffEnvKeys, formatEnvDiff } from '@wandolo/shared/env';
import { runCli } from '../cli.js';

const ROOT = process.cwd();
const ENV_PATH = path.join(ROOT, '.env');
const EXAMPLE_PATH = path.join(ROOT, '.env.example');

async function readOrNull(file: string): Promise<string | null> {
  try {
    return await fs.readFile(file, 'utf8');
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw err;
  }
}

async function main(): Promise<void> {
  const example = await readOrNull(EXAMPLE_PATH);
  if (example === null) {
    console.error(`[doctor:env] missing ${path.relative(ROOT, EXAMPLE_PATH)}`);
    process.exit(1);
  }
  const actual = await readOrNull(ENV_PATH);
  if (actual === null) {
    console.log(`[doctor:env] no .env yet — copy ${path.relative(ROOT, EXAMPLE_PATH)} to .env`);
    return;
  }
  const diff = diffEnvKeys(actual, example);
  const report = formatEnvDiff(diff, 'api');
  if (report === null) {
    console.log('[doctor:env] api .env is in sync with .env.example ✓');
    return;
  }
  console.error(report);
  console.error('\nFix by copying the missing keys from .env.example into .env.');
  process.exit(1);
}

runCli(import.meta.url, 'doctor:env', main);
