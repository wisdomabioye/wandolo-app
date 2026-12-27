// Central query key factory. Single source of truth for React Query keys
// so invalidations don't drift between hooks.
//
// Each domain exposes a `*Prefix()` helper that returns the common head of
// its keys — consumers use it for `invalidateQueries` so a refactor of the
// key shape stays a single-file change.

import { normalizeContinents, type CountriesListQuery } from '@wandolo/shared';

const COUNTRIES_LIST_PREFIX = ['countries', 'list'] as const;
const COUNTRIES_DETAIL_PREFIX = ['countries', 'detail'] as const;
const DAILY_TODAY_KEY = ['daily', 'today'] as const;
const PROGRESS_STATS_KEY = ['progress', 'stats'] as const;
const CHALLENGE_RESULTS_KEY = ['progress', 'challenge-results'] as const;
const CHALLENGE_PREFIX = ['challenge'] as const;
const JOURNAL_LIST_PREFIX = ['progress', 'journal', 'list'] as const;
const WEEKLY_CHALLENGE_KEY = ['weekly-challenge'] as const;
const PATHS_PREFIX = ['paths'] as const;
const PRACTICE_KEY = ['practice'] as const;
const ACHIEVEMENTS_LIST_KEY = ['achievements', 'list'] as const;

export const queryKeys = {
  daily: {
    today: () => DAILY_TODAY_KEY,
  },
  progress: {
    stats: () => PROGRESS_STATS_KEY,
    journalListPrefix: () => JOURNAL_LIST_PREFIX,
    journalList: (page = 1, limit = 50) =>
      [...JOURNAL_LIST_PREFIX, page, limit] as const,
    /** All visited country codes (every journal page aggregated) — for the map. */
    visitedCodes: () => [...JOURNAL_LIST_PREFIX, 'codes'] as const,
    challengeResults: () => CHALLENGE_RESULTS_KEY,
  },
  practice: {
    overview: () => PRACTICE_KEY,
  },
  challenge: {
    prefix: () => CHALLENGE_PREFIX,
    session: (ref: string) => [...CHALLENGE_PREFIX, 'session', ref] as const,
    /** Active session for a single country — used by the result screen so the
     *  review route can read it back from the cache. */
    submission: (countryRef: string) => [...CHALLENGE_PREFIX, 'submission', countryRef] as const,
  },
  weeklyChallenge: {
    current: () => WEEKLY_CHALLENGE_KEY,
  },
  paths: {
    prefix: () => PATHS_PREFIX,
    list: () => [...PATHS_PREFIX, 'list'] as const,
    detail: (idOrSlug: string) => [...PATHS_PREFIX, 'detail', idOrSlug] as const,
  },
  achievements: {
    list: () => ACHIEVEMENTS_LIST_KEY,
  },
  countries: {
    listPrefix: () => COUNTRIES_LIST_PREFIX,
    /** All explorable country codes (every list page aggregated) — for the globe. */
    allCodes: () => [...COUNTRIES_LIST_PREFIX, 'codes'] as const,
    list: (q: Partial<CountriesListQuery> = {}) =>
      [
        ...COUNTRIES_LIST_PREFIX,
        // Normalize so the same continent SET keys identically regardless of
        // toggle order; empty/absent collapses to null (same key as no filter).
        q.continent && q.continent.length > 0 ? normalizeContinents(q.continent) : null,
        q.search ?? null,
        q.page ?? 1,
        q.limit ?? 50,
      ] as const,
    detailPrefix: () => COUNTRIES_DETAIL_PREFIX,
    detail: (idOrCode: string) => [...COUNTRIES_DETAIL_PREFIX, idOrCode] as const,
  },
} as const;
