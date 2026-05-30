import { config } from '@roamer/eslint-config/react-internal';

/** @type {import("eslint").Linter.Config[]} */
export default [...config, { ignores: ['dist/**', 'coverage/**'] }];
