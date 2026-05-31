import { config } from '@wandolo/eslint-config/base';

/** @type {import('eslint').Linter.Config[]} */
export default [
  ...config,
  {
    ignores: ['dist/**', 'src/db/migrations/**', 'coverage/**'],
  },
];
