import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // Each test file gets a fresh module graph so env-stubbing in one file
    // doesn't bleed into another. Critical for db/client.ts which captures
    // DATABASE_URL at module load.
    isolate: true,
    pool: 'forks',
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
