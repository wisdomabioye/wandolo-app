import path from 'node:path';
import { defineConfig } from 'vitest/config';

// Mobile unit tests. RN-specific modules (`react-native-mmkv`,
// `expo-secure-store`, `react-native`) ship Flow-typed source code that
// rolldown can't parse, so we stub them globally in vitest.setup.ts.
// Tests pass their own DI stubs when they need to assert behavior.

export default defineConfig({
  resolve: {
    // Mirrors the `paths` in tsconfig.json.
    alias: {
      '@/assets': path.resolve(__dirname, 'assets'),
      '@': path.resolve(__dirname, 'src'),
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    setupFiles: ['./vitest.setup.ts'],
    isolate: true,
    pool: 'forks',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'text-summary', 'html'],
      include: ['src/**/*.ts', 'src/**/*.tsx'],
      exclude: [
        'src/**/*.test.ts',
        'src/**/*.test.tsx',
        'src/**/index.ts',
        // CLI process shims (env:example / doctor:env). Logic lives in
        // @wandolo/shared/env which is tested there.
        'src/**/*.cli.ts',
        // Expo Router screens are pure JSX; covered at integration time by
        // Maestro (R-08) and manual device runs, not by unit tests.
        'src/app/**',
        // Pure component files start landing in D-02+; until those have
        // matching @testing-library/react-native tests, exclude.
        'src/components/**',
        // Pre-D-01 scaffold files (A-07 theme constants + hooks). Tests
        // land alongside the stages that touch them (D-02 typography etc.).
        'src/constants/**',
        'src/hooks/**',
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
