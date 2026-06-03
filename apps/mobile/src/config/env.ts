// Centralized env-var contract for `@wandolo/mobile`. Per the no-hardcoding
// workflow rule, every env var the mobile app reads MUST appear in this
// schema — no `process.env.X` reads scattered across modules.
//
// Metro substitutes every literal `process.env.EXPO_PUBLIC_*` at bundle
// time, so the reads MUST appear lexically (we can't do
// `process.env[key]`). The `RAW` object below preserves that constraint.

import { z } from 'zod';

// ─── Schema ────────────────────────────────────────────────────────────────
// Single source of truth for valid env vars. Drift between this and
// `.env.example` is caught by `envExample.test.ts` (regenerates + compares).
export const EnvSchema = z.object({
  // API endpoint the mobile app POSTs to. Defaults to the local api dev server
  // so `pnpm install && pnpm dev` works out of the box; override for LAN /
  // staging.
  EXPO_PUBLIC_API_URL: z.string().default('http://localhost:4000'),

  // Google OAuth client IDs (C-06). Optional — auth feature degrades when missing.
  EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: z.string().optional(),
  EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID: z.string().optional(),
  EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: z.string().optional(),

  // Observability (O-03 / O-05). Optional — adapter no-ops when missing.
  EXPO_PUBLIC_SENTRY_DSN: z.string().optional(),
  EXPO_PUBLIC_POSTHOG_KEY: z.string().optional(),
  EXPO_PUBLIC_POSTHOG_HOST: z.string().default('https://app.posthog.com'),

  // Mapbox access token for the journal world map (K-03). Optional — the map
  // screen falls back to the grid when unset.
  EXPO_PUBLIC_MAPBOX_TOKEN: z.string().optional(),
});

export type Env = z.infer<typeof EnvSchema>;

// ─── Loader ────────────────────────────────────────────────────────────────

/** Raw, lexical reads — required for Metro's compile-time substitution. */
function readRaw(): Record<string, string | undefined> {
  return {
    EXPO_PUBLIC_API_URL: process.env.EXPO_PUBLIC_API_URL,
    EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
    EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID,
    EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
    EXPO_PUBLIC_SENTRY_DSN: process.env.EXPO_PUBLIC_SENTRY_DSN,
    EXPO_PUBLIC_POSTHOG_KEY: process.env.EXPO_PUBLIC_POSTHOG_KEY,
    EXPO_PUBLIC_POSTHOG_HOST: process.env.EXPO_PUBLIC_POSTHOG_HOST,
    EXPO_PUBLIC_MAPBOX_TOKEN: process.env.EXPO_PUBLIC_MAPBOX_TOKEN,
  };
}

let cached: Env | null = null;

/** Parse `process.env` against the schema. Lenient on missing optionals. */
export function loadEnv(source: Record<string, string | undefined> = readRaw()): Env {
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

/** Cached `loadEnv()`. Use this from anywhere that needs env values. */
export function getEnv(): Env {
  if (cached) return cached;
  cached = loadEnv();
  return cached;
}

/** Test-only — drop the cache so the next `getEnv()` re-parses. */
export function resetEnvCache(): void {
  cached = null;
}
