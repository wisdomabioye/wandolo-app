import { config } from '@roamer/eslint-config/base';

/** @type {import('eslint').Linter.Config[]} */
export default [
  ...config,
  {
    ignores: ['dist/**', 'src/db/migrations/**', 'coverage/**'],
  },
];
