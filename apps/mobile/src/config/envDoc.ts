// Sidecar documentation for the mobile `EnvSchema`. Single source of truth
// for section headers + onboarding comments in `apps/mobile/.env.example`.
// TypeScript enforces completeness via `EnvDoc<Env>`.

import type { EnvDoc } from '@wandolo/shared/env';
import type { Env } from './env';

const HEADER_LINES = [
  'apps/mobile env example. Copy to `.env` and fill values for local dev.',
  '',
  'Only variables prefixed `EXPO_PUBLIC_*` are inlined into the JS bundle.',
  'Anything without that prefix is invisible to the running app.',
];

/** Comment-prefixed header — bare `#` on blank lines, `# <text>` otherwise. */
export const ENV_EXAMPLE_HEADER = HEADER_LINES
  .map((line) => (line.length === 0 ? '#' : `# ${line}`))
  .join('\n');

export const ENV_SECTIONS: EnvDoc<Env> = {
  EXPO_PUBLIC_CONTENT_URL: {
    section: 'Content',
    comment:
      'The published `wandolo-content` site, including `/v1`. To test local\ncontent, serve its `dist` folder and use your machine\'s LAN IP.',
  },
  EXPO_PUBLIC_SENTRY_DSN: { section: 'Crash reporting' },
};
