// F-14 — Tier-aware per-endpoint rate limits per `03-ARCH §9`.
//
// Two tiers in V1:
//   - `anon`   — no token OR `authProvider === 'anonymous'`
//   - `authed` — any signed-in user (Google/Apple). Premium tier differentiation
//                lands when M-* introduces `isPremium` in the JWT or a cache.
//
// All limits are per 60s window. Map keyed by Fastify route URL string —
// match what `routeOptions.url` returns at handler resolution. Routes not
// in this map fall through to GLOBAL_LIMITS.

export interface TierLimits {
  /** Max requests per `windowMs` for unauthenticated callers. */
  anon: number;
  /** Max requests per `windowMs` for authenticated callers. */
  authed: number;
  /** Window length in milliseconds. */
  windowMs: number;
}

const ONE_MINUTE_MS = 60_000;

/** Default cap for any route not explicitly listed. */
export const GLOBAL_LIMITS: TierLimits = {
  anon: 60,
  authed: 120,
  windowMs: ONE_MINUTE_MS,
};

/** Per-endpoint overrides. Keyed by `Fastify` route URL (no path params expanded). */
export const RATE_LIMITS: ReadonlyMap<string, TierLimits> = new Map([
  ['/countries', { anon: 20, authed: 120, windowMs: ONE_MINUTE_MS }],
  ['/countries/:id', { anon: 10, authed: 60, windowMs: ONE_MINUTE_MS }],
  ['/daily', { anon: 20, authed: 60, windowMs: ONE_MINUTE_MS }],
  ['/progress/explore', { anon: 0, authed: 30, windowMs: ONE_MINUTE_MS }],
  ['/users/me', { anon: 0, authed: 30, windowMs: ONE_MINUTE_MS }],
  // Auth routes get generous limits so first-launch + sign-in retries work.
  ['/auth/anonymous', { anon: 10, authed: 10, windowMs: ONE_MINUTE_MS }],
  ['/auth/login', { anon: 10, authed: 10, windowMs: ONE_MINUTE_MS }],
  ['/auth/upgrade', { anon: 10, authed: 10, windowMs: ONE_MINUTE_MS }],
  ['/auth/me', { anon: 0, authed: 60, windowMs: ONE_MINUTE_MS }],
]);

export type Tier = 'anon' | 'authed';

/** Tier inference from the verified JWT (or its absence). */
export function tierFor(authProvider: string | undefined): Tier {
  if (!authProvider) return 'anon';
  return authProvider === 'anonymous' ? 'anon' : 'authed';
}

/** Resolve the cap for a route + tier. Falls back to GLOBAL_LIMITS. */
export function limitFor(routeUrl: string, tier: Tier): TierLimits & { max: number } {
  const limits = RATE_LIMITS.get(routeUrl) ?? GLOBAL_LIMITS;
  return { ...limits, max: limits[tier] };
}
