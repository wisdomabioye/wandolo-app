// Single source of truth for Redis cache keys.
//
// All builders prepend `CACHE_VERSION` so a schema-changing deploy can bump
// the version and naturally invalidate stale payloads (instead of risking
// the type-cast in `cache.ts` returning a half-shape).

import type { CountriesListQuery } from '@wandolo/shared';

/** Bump when the on-the-wire shape of a cached payload changes. */
export const CACHE_VERSION = 'v1';

function prefix(rest: string): string {
  return `${CACHE_VERSION}:${rest}`;
}

/** Per-(filter, page) key for `GET /countries`.
 *
 * Absent filters use the empty string as the sentinel — `Continent` is a
 * non-empty enum and `search` is `z.string().min(1)`, so user input can
 * never collide with the sentinel (avoids the prior `search='NONE'` →
 * `'none'` → unfiltered-cache poisoning).
 */
export function countriesListCacheKey(
  q: Pick<CountriesListQuery, 'continent' | 'search' | 'page' | 'limit'>,
): string {
  // The schema normalizes `continent` to a deduped + canonically-sorted array,
  // so joining is order-stable → the same filter always hits the same key.
  const continent = (q.continent ?? []).join(',');
  const search = (q.search ?? '').toLowerCase();
  return prefix(`countries:list:${continent}:${search}:${q.page}:${q.limit}`);
}

/**
 * Per-(country, user) key for `GET /countries/:id`. `idOrCode` is whatever
 * alias the client requested; the route caches three entries for the same
 * row when callers use different forms. Anonymous reads key as `none`.
 */
export function countryDetailCacheKey(idOrCode: string, userId: string | null): string {
  return prefix(`countries:detail:${idOrCode.toLowerCase()}:${userId ?? 'none'}`);
}

/**
 * Every cache alias a single country may be stored under for one user.
 * Used by the explore route to nuke all three when `userProgress` flips.
 */
export function countryDetailCacheAliases(
  country: { id: string; code: string; code3: string },
  userId: string,
): readonly [string, string, string] {
  return [
    countryDetailCacheKey(country.id, userId),
    countryDetailCacheKey(country.code, userId),
    countryDetailCacheKey(country.code3, userId),
  ];
}

/** Per-day key for `GET /daily`. */
export function dailyCacheKey(dateString: string): string {
  return prefix(`daily:${dateString}`);
}

/** Cache-key prefix per content table → used to flush a whole content namespace
 *  after a re-seed (the DB changed, so every cached payload under it is stale).
 *  Keyed by the seed runner's table names. Tables absent here (e.g. per-user
 *  achievements) are invalidated by their own mutation paths, not by re-seed. */
export const CONTENT_CACHE_PREFIXES: Readonly<Record<string, string>> = {
  countries: prefix('countries:'), // covers both list + detail
  learning_paths: prefix('paths:'),
  daily_discoveries: prefix('daily:'),
};

/** Per-user key for `GET /progress/stats` (I-05). */
export function progressStatsCacheKey(userId: string): string {
  return prefix(`progress:stats:${userId}`);
}

/** Anti-cheat key holding the question IDs served by H-01. H-02 verifies
 *  the submission references only IDs from this set. 5 min TTL. */
export function challengeActiveCacheKey(userId: string, countryId: string): string {
  return prefix(`challenge:active:${userId}:${countryId}`);
}

/** TTL constant lives next to the key for discoverability. */
export const CHALLENGE_ACTIVE_TTL_SECONDS = 5 * 60;

/** Per-user achievements list (I-07). 5 min TTL; mutations invalidate. */
export function achievementsListCacheKey(userId: string): string {
  return prefix(`achievements:${userId}`);
}

/** Per-user recent challenge-results feed (H-00). 30s TTL; a new attempt
 *  (challenge submit) invalidates it. Single key per user — the feed is a
 *  fixed-size list, never caller-paginated, so there's nothing else to vary. */
export function recentChallengeResultsCacheKey(userId: string): string {
  return prefix(`challenge-results:${userId}`);
}

/** TTL for the recent challenge-results feed (H-00). */
export const RECENT_CHALLENGE_RESULTS_TTL_SECONDS = 30;

/** Per-user learning-paths list (L-01). 1h TTL. */
export function pathsListCacheKey(userId: string): string {
  return prefix(`paths:list:${userId}`);
}

/** Per-(path, user) detail (L-01). 60s TTL. */
export function pathDetailCacheKey(idOrSlug: string, userId: string): string {
  return prefix(`paths:detail:${idOrSlug}:${userId}`);
}
