// F-14 — Tier-aware per-endpoint rate limits per `03-ARCH §9`.
//
// Two tiers in V1:
//   - `anon`   — no token OR `authProvider === 'anonymous'`
//   - `authed` — any signed-in user (Google/Apple). Premium tier differentiation
//                lands when M-* introduces `isPremium` in the JWT or a cache.
//
// All limits are per 60s window. The map accepts TWO key shapes:
//   - `'METHOD URL'` — e.g. `'PATCH /users/me'`. Method-specific override.
//   - `'URL'`        — e.g. `'/users/me'`. Fallback when no method-key matches.
// Resolution order is method-key → URL-key → GLOBAL_LIMITS. This lets PATCH
// and DELETE on the same URL diverge (sensitive actions like account delete
// stay anon: 0 while cosmetic edits like display-name allow a small budget).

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

/** Per-endpoint overrides. Keys are either `'METHOD URL'` (method-specific) or
 *  `'URL'` (any method). Method keys win over URL keys for the same route. */
export const RATE_LIMITS: ReadonlyMap<string, TierLimits> = new Map([
  ['/countries', { anon: 20, authed: 120, windowMs: ONE_MINUTE_MS }],
  ['/countries/:id', { anon: 10, authed: 60, windowMs: ONE_MINUTE_MS }],
  ['/daily', { anon: 20, authed: 60, windowMs: ONE_MINUTE_MS }],

  // /progress/explore — fired by app/country/[code].tsx on every country
  // open. Anon users MUST be able to accumulate XP / streak / explored
  // count (the entire stats card + ambient `after-3-explorations` trigger
  // depend on this). Equal budget — per-user/IP abuse is throttled by the
  // shared cap, not by tier discrimination.
  ['/progress/explore', { anon: 30, authed: 30, windowMs: ONE_MINUTE_MS }],

  // /users/me — PATCH (cosmetic profile edits) diverges from DELETE
  // (account deletion). Anon users may edit displayName (the field already
  // survives the upgrade flow); the profanity filter in the handler is the
  // primary abuse defense. DELETE stays anon: 0 — deleting an anon row is
  // meaningless (uninstall already wipes it locally). UX note: the mobile
  // Profile screen should hide the Delete row for anonymous users so they
  // don't tap it and see a 429 ("Too many requests"); for now the 429 is
  // the conservative posture if the UI ever forgets.
  ['PATCH /users/me', { anon: 5, authed: 30, windowMs: ONE_MINUTE_MS }],
  ['DELETE /users/me', { anon: 0, authed: 30, windowMs: ONE_MINUTE_MS }],

  // Auth routes get generous limits so first-launch + sign-in retries work.
  ['/auth/anonymous', { anon: 10, authed: 10, windowMs: ONE_MINUTE_MS }],
  ['/auth/login', { anon: 10, authed: 10, windowMs: ONE_MINUTE_MS }],
  ['/auth/upgrade', { anon: 10, authed: 10, windowMs: ONE_MINUTE_MS }],

  // /auth/me — called by `bootstrapSession` on every cold start +
  // `useAppForegroundRefresh` (F-16) + `useUpdateProfile` invalidation.
  // Anon JWT users hit it as often as authed users; identical read.
  ['/auth/me', { anon: 60, authed: 60, windowMs: ONE_MINUTE_MS }],
]);

export type Tier = 'anon' | 'authed';

/** Tier inference from the verified JWT (or its absence). */
export function tierFor(authProvider: string | undefined): Tier {
  if (!authProvider) return 'anon';
  return authProvider === 'anonymous' ? 'anon' : 'authed';
}

/** Resolve the cap for a method + route + tier.
 *  Resolution: `'METHOD URL'` key → `'URL'` key → GLOBAL_LIMITS. */
export function limitFor(
  method: string,
  routeUrl: string,
  tier: Tier,
): TierLimits & { max: number } {
  // Normalize method to upper-case so callers can pass either.
  const methodKey = `${method.toUpperCase()} ${routeUrl}`;
  const limits =
    RATE_LIMITS.get(methodKey) ?? RATE_LIMITS.get(routeUrl) ?? GLOBAL_LIMITS;
  return { ...limits, max: limits[tier] };
}
