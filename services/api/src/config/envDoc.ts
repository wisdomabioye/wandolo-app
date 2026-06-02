// Sidecar documentation for the api `EnvSchema`. Single source of truth for
// section headers + onboarding comments in `services/api/.env.example`.
// Drift between this map and the schema is caught at TS compile time (the
// `EnvDoc<Env>` type forces every key to be present), and drift between this
// map and `.env.example` is caught by `envExample.test.ts`.

import type { EnvDoc } from '@wandolo/shared/env';
import type { Env } from './env';

export const ENV_SECTIONS: EnvDoc<Env> = {
  NODE_ENV: { section: 'Server' },
  PORT: { section: 'Server' },
  HOST: { section: 'Server' },

  CORS_ALLOWED_ORIGINS: {
    section: 'CORS',
    comment:
      'Q-02 — comma-separated extra origins beyond the first-party web + admin\ndomains (e.g. preview deployments). Empty in dev (permissive).',
  },

  DATABASE_URL: {
    section: 'Database',
    comment:
      'Generic Postgres (any provider that speaks postgresql://).\nPer `feedback_database_provider.md`: NOT Neon-specific. The same DATABASE_URL\npattern works against local Postgres, Coolify, DigitalOcean, RDS, etc.',
  },
  DATABASE_URL_STAGING: { section: 'Database' },
  DATABASE_URL_PROD: { section: 'Database' },
  DATABASE_URL_TEST: {
    section: 'Database',
    comment:
      'Integration tests use this (loaded by vitest.config.ts). Local convention:\n`wandolo_test` database on the same Postgres instance as DATABASE_URL.',
  },

  REDIS_URL: {
    section: 'Redis',
    comment:
      'B-01 — provider-agnostic. Leave blank to disable Redis-dependent features\n(the /health endpoint reports "skipped" rather than failing).',
  },

  JWT_SECRET: {
    section: 'Auth (Phase C — per ADR-0002: Google + Apple OAuth + self-issued JWT)',
    comment:
      'Wandolo issues its own JWT. Generate per env: `openssl rand -base64 32`.\nRequired for the API to issue or verify tokens.',
  },
  GOOGLE_IOS_CLIENT_ID: {
    section: 'Auth (Phase C — per ADR-0002: Google + Apple OAuth + self-issued JWT)',
    comment:
      'Google OAuth client IDs. Create in https://console.cloud.google.com →\nAPIs & Services → Credentials → OAuth 2.0 Client IDs. Three are needed\nbecause Apple/Android/Web each get a separate ID.\nUsed by the API to verify Google ID tokens (audience check).',
  },
  GOOGLE_ANDROID_CLIENT_ID: {
    section: 'Auth (Phase C — per ADR-0002: Google + Apple OAuth + self-issued JWT)',
  },
  GOOGLE_WEB_CLIENT_ID: {
    section: 'Auth (Phase C — per ADR-0002: Google + Apple OAuth + self-issued JWT)',
  },
  APPLE_TEAM_ID: {
    section: 'Auth (Phase C — per ADR-0002: Google + Apple OAuth + self-issued JWT)',
    comment:
      'Apple Sign-In. Create in https://developer.apple.com → Certificates,\nIdentifiers & Profiles. The .p8 private key must be base64-encoded\n(single-line) for safe env transport: `base64 < AuthKey_XXXXXXXXXX.p8`.',
  },
  APPLE_SERVICE_ID: {
    section: 'Auth (Phase C — per ADR-0002: Google + Apple OAuth + self-issued JWT)',
  },
  APPLE_KEY_ID: {
    section: 'Auth (Phase C — per ADR-0002: Google + Apple OAuth + self-issued JWT)',
  },
  APPLE_PRIVATE_KEY_BASE64: {
    section: 'Auth (Phase C — per ADR-0002: Google + Apple OAuth + self-issued JWT)',
  },

  SENTRY_DSN: { section: 'Observability (Phase O)' },
  POSTHOG_KEY: { section: 'Observability (Phase O)' },
  POSTHOG_HOST: { section: 'Observability (Phase O)' },

  UNSPLASH_ACCESS_KEY: {
    section: 'Content tooling (E-02)',
    comment: 'Optional — content:fetch degrades gracefully without it.',
  },
  OPENROUTER_API_KEY: {
    section: 'Content tooling (E-02)',
    comment:
      'Optional — AI-assisted image curation (OpenRouter, OpenAI-compatible).\nWith it, content:images:fetch derives smarter search queries and picks the\nbest candidate by VISION (rejecting wrong subjects). Without it, the\nheuristic query + title re-ranking run unchanged. Key: https://openrouter.ai/keys',
  },
  OPENROUTER_MODEL: {
    section: 'Content tooling (E-02)',
    comment: 'Optional text model override for caption understanding (default in ai.ts).',
  },
  OPENROUTER_VISION_MODEL: {
    section: 'Content tooling (E-02)',
    comment: 'Optional vision model override for image picking (default in ai.ts).',
  },

  EXPLORE_DAILY_LIMIT: {
    section: 'Gameplay feature flags',
    comment:
      'F-15 free-tier daily exploration cap. Unset or 0 = OFF (unlimited) — the V1\ndefault (free, no cap). Set a positive value (e.g. 5) to enable it later\n(e.g. when premium ships as the relief valve).',
  },

  R2_ACCOUNT_ID: {
    section: 'Media (Phase E — per session-3 directive: Cloudflare R2, not Cloudinary)',
    comment:
      'R2 = S3-compatible object storage. Create at https://dash.cloudflare.com → R2.',
  },
  R2_ACCESS_KEY_ID: {
    section: 'Media (Phase E — per session-3 directive: Cloudflare R2, not Cloudinary)',
  },
  R2_SECRET_ACCESS_KEY: {
    section: 'Media (Phase E — per session-3 directive: Cloudflare R2, not Cloudinary)',
  },
  R2_BUCKET: {
    section: 'Media (Phase E — per session-3 directive: Cloudflare R2, not Cloudinary)',
  },
  R2_PUBLIC_URL: {
    section: 'Media (Phase E — per session-3 directive: Cloudflare R2, not Cloudinary)',
    comment:
      'Public URL for uploaded assets (R2 custom domain or .r2.dev URL).',
  },
};
