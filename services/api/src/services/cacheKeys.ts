// Single source of truth for Redis cache keys.
//
// All builders prepend `CACHE_VERSION` so a schema-changing deploy can bump
// the version and naturally invalidate stale payloads (instead of risking
// the type-cast in `cache.ts` returning a half-shape).

import type { CountriesListQuery } from '@roamer/shared';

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
  const continent = q.continent ?? '';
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
