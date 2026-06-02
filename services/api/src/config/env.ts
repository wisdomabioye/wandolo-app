// Centralized env-var contract for `@wandolo/api`. Per the no-hardcoding
// workflow rule, every env var the api reads MUST appear in this schema —
// no `process.env.X` reads scattered across modules.
//
// Design:
//   - Zod schema parses + types `process.env` once on first call to `getEnv()`.
//   - Auth-related vars are individually `.optional()` so the api can boot in
//     environments that haven't been fully provisioned yet. Verify functions
//     in C-03 fail fast at call time when their specific var is missing.
//   - `loadEnv()` exposed for tests that want to bypass the cache.
//   - Tests use the existing `vi.stubEnv` pattern (vitest.config.ts already
//     pre-loads `.env` so dev values are available in tests by default).

import { z } from 'zod';
import { BRAND, url } from '@wandolo/config';

// ─── Schema ────────────────────────────────────────────────────────────────
// Keep this list as the single source of truth for valid env vars. Exported
// so `envDoc.ts` and the `env:example` CLI / drift-guard test can introspect it.
export const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'staging', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  HOST: z.string().default('0.0.0.0'),

  // CORS allowlist (Q-02). Comma-separated extra origins beyond the first-party
  // web + admin domains, e.g. preview deployments. Empty in dev (permissive).
  CORS_ALLOWED_ORIGINS: z.string().optional(),

  // Database — required for any DB-touching code; optional here because
  // db/client.ts has its own deferred check that fires on first use.
  DATABASE_URL: z.string().optional(),
  DATABASE_URL_STAGING: z.string().optional(),
  DATABASE_URL_PROD: z.string().optional(),
  DATABASE_URL_TEST: z.string().optional(),

  // Redis
  REDIS_URL: z.string().optional(),

  // Auth (per ADR-0002). Each is optional at boot; required at call-site of
  // its specific feature. JWT_SECRET is technically required for ANY auth
  // operation — verified by `requireJwtSecret()` in C-03.
  JWT_SECRET: z.string().min(32).optional(),
  GOOGLE_IOS_CLIENT_ID: z.string().optional(),
  GOOGLE_ANDROID_CLIENT_ID: z.string().optional(),
  GOOGLE_WEB_CLIENT_ID: z.string().optional(),
  APPLE_TEAM_ID: z.string().optional(),
  APPLE_SERVICE_ID: z.string().optional(),
  APPLE_KEY_ID: z.string().optional(),
  APPLE_PRIVATE_KEY_BASE64: z.string().optional(),

  // Observability
  SENTRY_DSN: z.string().optional(),
  POSTHOG_KEY: z.string().optional(),
  POSTHOG_HOST: z.string().default('https://app.posthog.com'),

  // Content tooling (E-02 fetchers). Optional — fetch degrades without them.
  UNSPLASH_ACCESS_KEY: z.string().optional(),
  // AI-assisted image curation (OpenRouter, OpenAI-compatible). Optional — the
  // fetcher's heuristic query + title re-ranking run unchanged when unset. The
  // model overrides default to sensible choices in content/images/ai.ts.
  OPENROUTER_API_KEY: z.string().optional(),
  OPENROUTER_MODEL: z.string().optional(),
  OPENROUTER_VISION_MODEL: z.string().optional(),

  // Gameplay feature flags.
  // F-15 free-tier daily exploration cap. Unset or 0 = OFF (unlimited) — the V1
  // default (launches free, no cap). Set a positive value (e.g. 5) to enable the
  // cap, e.g. once premium ships as the relief valve. Without this flag the cap
  // would silently turn on wherever Redis is configured.
  EXPLORE_DAILY_LIMIT: z.coerce.number().int().min(0).optional(),

  // Media — Cloudflare R2 (per session-3 directive)
  R2_ACCOUNT_ID: z.string().optional(),
  R2_ACCESS_KEY_ID: z.string().optional(),
  R2_SECRET_ACCESS_KEY: z.string().optional(),
  R2_BUCKET: z.string().optional(),
  R2_PUBLIC_URL: z.string().optional(),
});

export type Env = z.infer<typeof EnvSchema>;

// ─── Loader ────────────────────────────────────────────────────────────────

let cached: Env | null = null;

/** Parse `process.env` against the schema. Throws a flat error on validation failure. */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  // Treat empty strings as undefined so `.optional()` works for unfilled values.
  const sanitized: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(source)) {
    sanitized[k] = v === '' ? undefined : v;
  }
  const parsed = EnvSchema.safeParse(sanitized);
  if (!parsed.success) {
    const flat = parsed.error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    throw new Error(`Invalid env: ${flat}`);
  }
  return parsed.data;
}

/** Cached `loadEnv()`. Call this from anywhere that needs env values. */
export function getEnv(): Env {
  if (cached) return cached;
  cached = loadEnv();
  return cached;
}

/** Test/reload helper — drops the cache. */
export function resetEnvCache(): void {
  cached = null;
}

/**
 * The CORS allowlist (Q-02): first-party web + admin origins (from
 * `@wandolo/config`, never hardcoded here) plus any comma-separated extras in
 * `CORS_ALLOWED_ORIGINS`. De-duplicated. Used by the prod CORS origin check.
 */
export function corsAllowedOrigins(): readonly string[] {
  const extras = (getEnv().CORS_ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const firstParty = [url(BRAND.webDomain), url(BRAND.adminDomain)];
  return Array.from(new Set([...firstParty, ...extras]));
}

// ─── Feature-required getters ──────────────────────────────────────────────
// Each verify/sign feature calls its own require helper at use-time. This
// keeps the boot path lenient while ensuring features fail fast with a
// readable message instead of silently misbehaving.

export function requireJwtSecret(): string {
  const env = getEnv();
  if (!env.JWT_SECRET) {
    throw new Error(
      'JWT_SECRET is not set. Generate one with `openssl rand -base64 32` and put it in services/api/.env',
    );
  }
  return env.JWT_SECRET;
}

export function requireGoogleClientIds(): {
  iosClientId: string;
  androidClientId: string;
  webClientId: string;
} {
  const env = getEnv();
  const missing: string[] = [];
  if (!env.GOOGLE_IOS_CLIENT_ID) missing.push('GOOGLE_IOS_CLIENT_ID');
  if (!env.GOOGLE_ANDROID_CLIENT_ID) missing.push('GOOGLE_ANDROID_CLIENT_ID');
  if (!env.GOOGLE_WEB_CLIENT_ID) missing.push('GOOGLE_WEB_CLIENT_ID');
  if (missing.length > 0) {
    throw new Error(`Google OAuth not configured. Missing: ${missing.join(', ')}`);
  }
  return {
    iosClientId: env.GOOGLE_IOS_CLIENT_ID!,
    androidClientId: env.GOOGLE_ANDROID_CLIENT_ID!,
    webClientId: env.GOOGLE_WEB_CLIENT_ID!,
  };
}

export function requireAppleConfig(): {
  teamId: string;
  serviceId: string;
  keyId: string;
  privateKey: string;
} {
  const env = getEnv();
  const missing: string[] = [];
  if (!env.APPLE_TEAM_ID) missing.push('APPLE_TEAM_ID');
  if (!env.APPLE_SERVICE_ID) missing.push('APPLE_SERVICE_ID');
  if (!env.APPLE_KEY_ID) missing.push('APPLE_KEY_ID');
  if (!env.APPLE_PRIVATE_KEY_BASE64) missing.push('APPLE_PRIVATE_KEY_BASE64');
  if (missing.length > 0) {
    throw new Error(`Apple Sign-In not configured. Missing: ${missing.join(', ')}`);
  }
  // `Buffer.from(..., 'base64')` is lenient — it doesn't throw on malformed
  // input, it just decodes what it can. So we don't try/catch here; the
  // PEM-marker check below is the real validation.
  const privateKey = Buffer.from(env.APPLE_PRIVATE_KEY_BASE64!, 'base64').toString('utf8');
  if (!privateKey.includes('PRIVATE KEY')) {
    throw new Error(
      'APPLE_PRIVATE_KEY_BASE64 decoded value does not look like a PEM private key (missing "PRIVATE KEY" marker)',
    );
  }
  return {
    teamId: env.APPLE_TEAM_ID!,
    serviceId: env.APPLE_SERVICE_ID!,
    keyId: env.APPLE_KEY_ID!,
    privateKey,
  };
}
