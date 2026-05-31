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
  '',
  'Apple Sign-In: no mobile env vars needed — `expo-apple-authentication`',
  'reads the iOS bundle id + capability from app.json; secrets live on api.',
];

/** Comment-prefixed header — bare `#` on blank lines, `# <text>` otherwise. */
export const ENV_EXAMPLE_HEADER = HEADER_LINES
  .map((line) => (line.length === 0 ? '#' : `# ${line}`))
  .join('\n');

export const ENV_SECTIONS: EnvDoc<Env> = {
  EXPO_PUBLIC_API_URL: {
    section: 'API endpoint',
    comment:
      'The api host the mobile app should hit. Default points at the local api\ndev server. For physical-device testing, replace `localhost` with your\nmachine\'s LAN IP (e.g. http://192.168.1.20:4000).',
  },

  EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: {
    section: 'Google Sign-In (Phase C-06)',
    comment:
      'Three OAuth client IDs from https://console.cloud.google.com → Credentials.\nCreated at C-02. Used by `@react-native-google-signin/google-signin` to\nrequest a Google ID token, which is then POSTed to the api for verification.',
  },
  EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID: { section: 'Google Sign-In (Phase C-06)' },
  EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: { section: 'Google Sign-In (Phase C-06)' },

  EXPO_PUBLIC_SENTRY_DSN: { section: 'Observability (Phase O-03 / O-05)' },
  EXPO_PUBLIC_POSTHOG_KEY: { section: 'Observability (Phase O-03 / O-05)' },
  EXPO_PUBLIC_POSTHOG_HOST: { section: 'Observability (Phase O-03 / O-05)' },
};
