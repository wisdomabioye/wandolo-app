// Programmatic migrator — applies pending migrations against DATABASE_URL.
//
// Used by the container entrypoint (and runnable locally via `pnpm db:migrate:run`).
// drizzle-kit (`db:migrate`) is a devDependency and is pruned from the --prod
// Docker image; `drizzle-orm`'s migrator IS a prod dependency, so this runs in
// the deployed image. Idempotent — drizzle records applied migrations in the
// `drizzle.__drizzle_migrations` table and skips them on re-run.

import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { runCli } from '../cli.js';

const MIGRATIONS_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'migrations');

async function main(): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error('DATABASE_URL is not set');
  }
  // A single dedicated connection; closed in finally so the process exits.
  const client = postgres(url, { max: 1, onnotice: () => {} });
  try {
    await migrate(drizzle(client), { migrationsFolder: MIGRATIONS_DIR });
    console.log('[migrate] migrations applied');
  } finally {
    await client.end({ timeout: 5 });
  }
}

runCli(import.meta.url, 'migrate', main);
