import { config } from '@wandolo/eslint-config/base';

/** @type {import('eslint').Linter.Config[]} */
export default [
  ...config,
  {
    ignores: ['dist/**', 'src/db/migrations/**', 'coverage/**'],
  },
  {
    // Standalone operator scripts (plain Node ESM, not part of the tsc build) —
    // give them Node globals so they lint clean.
    files: ['scripts/**/*.mjs'],
    languageOptions: {
      globals: {
        process: 'readonly',
        console: 'readonly',
        Buffer: 'readonly',
        URL: 'readonly',
      },
    },
  },
];
