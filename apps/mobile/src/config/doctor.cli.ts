// `pnpm doctor:env` — see services/api/src/config/doctor.cli.ts for the
// pattern. Same diff, mobile-scoped. Self-contained tsx script (no shared
// CLI helper in mobile workspace).

import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { diffEnvKeys, formatEnvDiff } from '@wandolo/shared/env';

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
  const report = formatEnvDiff(diff, 'mobile');
  if (report === null) {
    console.log('[doctor:env] mobile .env is in sync with .env.example ✓');
    return;
  }
  console.error(report);
  console.error('\nFix by copying the missing keys from .env.example into .env.');
  process.exit(1);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
