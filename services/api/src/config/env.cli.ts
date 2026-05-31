// `pnpm env:example` — (re)generate services/api/.env.example from EnvSchema
// + ENV_SECTIONS. Drift between the schema and the example file is caught by
// `envExample.test.ts`; this CLI is what you run to fix that drift.
//
// Process shim; logic lives in @wandolo/shared/env (excluded from coverage).

import { promises as fs } from 'node:fs';
import path from 'node:path';
import { serializeEnvExample } from '@wandolo/shared/env';
import { runCli } from '../cli.js';
import { EnvSchema } from './env.js';
import { ENV_SECTIONS } from './envDoc.js';

const OUT = path.resolve(process.cwd(), '.env.example');

async function main(): Promise<void> {
  const contents = serializeEnvExample(EnvSchema, ENV_SECTIONS);
  await fs.writeFile(OUT, contents, 'utf8');
  console.log(`[env:example] wrote ${path.relative(process.cwd(), OUT)}`);
}

runCli(import.meta.url, 'env:example', main);
