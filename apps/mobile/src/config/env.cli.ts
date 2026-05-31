// `pnpm env:example` — (re)generate apps/mobile/.env.example from EnvSchema
// + ENV_SECTIONS. Drift between schema and example is caught by
// `envExample.test.ts`; this CLI is what you run to fix that drift.
//
// Plain tsx script (no `runCli` helper here — mobile workspace doesn't ship
// the api's CLI infrastructure; this stays self-contained).

import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serializeEnvExample } from '@wandolo/shared/env';
import { EnvSchema } from './env';
import { ENV_EXAMPLE_HEADER, ENV_SECTIONS } from './envDoc';

const OUT = path.resolve(process.cwd(), '.env.example');

async function main(): Promise<void> {
  const contents = serializeEnvExample(EnvSchema, ENV_SECTIONS, { header: ENV_EXAMPLE_HEADER });
  await fs.writeFile(OUT, contents, 'utf8');
  console.log(`[env:example] wrote ${path.relative(process.cwd(), OUT)}`);
}

// Run only when invoked directly (not when imported by tests).
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
