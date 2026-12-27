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
  // Where the published content lives (the `wandolo-content` GitHub Pages
  // site, up to and including the version folder).
  EXPO_PUBLIC_CONTENT_URL: z
    .string()
    .url()
    .default('https://wisdomabioye.github.io/wandolo-content/v1'),

  // Crash reporting. Optional — off when missing.
  EXPO_PUBLIC_SENTRY_DSN: z.string().optional(),
});

export type Env = z.infer<typeof EnvSchema>;

// ─── Loader ────────────────────────────────────────────────────────────────

/** Raw, lexical reads — required for Metro's compile-time substitution. */
function readRaw(): Record<string, string | undefined> {
  return {
    EXPO_PUBLIC_CONTENT_URL: process.env.EXPO_PUBLIC_CONTENT_URL,
    EXPO_PUBLIC_SENTRY_DSN: process.env.EXPO_PUBLIC_SENTRY_DSN,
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
