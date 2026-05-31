// Drift-guard for apps/mobile/.env.example. If this fails: run `pnpm
// env:example` from apps/mobile/ and commit.

import { promises as fs } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { serializeEnvExample, diffEnvKeys } from '@wandolo/shared/env';
import { EnvSchema } from './env';
import { ENV_EXAMPLE_HEADER, ENV_SECTIONS } from './envDoc';

const ENV_EXAMPLE_PATH = path.resolve(process.cwd(), '.env.example');

describe('.env.example drift guard', () => {
  it('matches the schema-generated output exactly', async () => {
    const committed = await fs.readFile(ENV_EXAMPLE_PATH, 'utf8');
    const generated = serializeEnvExample(EnvSchema, ENV_SECTIONS, { header: ENV_EXAMPLE_HEADER });
    expect(committed).toBe(generated);
  });

  it('declares every key in EnvSchema (no schema → example drift)', async () => {
    const committed = await fs.readFile(ENV_EXAMPLE_PATH, 'utf8');
    const generated = serializeEnvExample(EnvSchema, ENV_SECTIONS, { header: ENV_EXAMPLE_HEADER });
    const diff = diffEnvKeys(committed, generated);
    expect(diff).toEqual({ missing: [], extra: [] });
  });
});
