import { defineConfig } from 'vitest/config';
import { loadEnv } from 'vite';

// Surface `.env` to tests (DATABASE_URL_TEST is the key one — integration
// tests for db/schema/* self-skip when absent, so CI environments without a
// Postgres can still run unit tests).
const env = loadEnv('', process.cwd(), '');
for (const [k, v] of Object.entries(env)) {
  if (process.env[k] === undefined) process.env[k] = v;
}

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // Each test file gets a fresh module graph so env-stubbing in one file
    // doesn't bleed into another. Critical for db/client.ts which captures
    // DATABASE_URL at module load.
    isolate: true,
    pool: 'forks',
    // Integration tests (src/db/schema/*.test.ts) share a single
    // wandolo_test database. Running test files in parallel would race on
    // truncations and FK targets. Serializing files keeps isolation honest;
    // total wall time is dominated by the few-second client.test.ts probes,
    // not by file count.
    fileParallelism: false,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'text-summary', 'html'],
      include: ['src/**/*.ts'],
      exclude: [
        'src/**/*.test.ts',
        // `src/index.ts` is the process entry — testing signal handlers +
        // listen() requires a real port and signal injection. Covered by
        // smoke tests, not unit tests.
        'src/index.ts',
        // Drizzle schema files are pure pgTable declarations; no logic to test.
        // They're exercised by integration tests (R-02+) once a DB lands.
        'src/db/schema/**',
        // Seed CLI entry shim — same reasoning as src/index.ts. Testable
        // logic lives in src/db/seed/runner.ts.
        'src/db/seed/index.ts',
        // Content CLI entry shims (content:validate / content:fetch) — process
        // shims like the above; their logic lives in src/content/**/*.ts.
        'src/**/*.cli.ts',
        // Shared CLI plumbing — `isCliEntry` is unit-tested in cli.test.ts; the
        // process.exit branch in `runCli` is shim territory.
        'src/cli.ts',
        // Real-world network/fs effects for the image CLIs (download retry, fetch
        // deps) — extracted from the *.cli.ts shims for reuse; same shim category.
        // The pure logic they drive (fetchBinaries/credits) is unit-tested.
        'src/content/images/fetchDeps.ts',
        // Test infrastructure (helpers, the compile-time zod-drift assertion).
        // db.ts helpers are exercised transitively by integration tests;
        // zod-drift.ts has no runtime — it exists only for tsc.
        'src/__tests__/**',
      ],
      thresholds: {
        lines: 90,
        functions: 90,
        branches: 85,
        statements: 90,
      },
    },
  },
});
