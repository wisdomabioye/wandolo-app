// Central query key factory. Single source of truth for React Query keys
// so invalidations don't drift between hooks.
//
// Each domain exposes a `*Prefix()` helper that returns the common head of
// its keys — consumers use it for `invalidateQueries` so a refactor of the
// key shape stays a single-file change.

import type { CountriesListQuery } from '@roamer/shared';

const COUNTRIES_LIST_PREFIX = ['countries', 'list'] as const;
const COUNTRIES_DETAIL_PREFIX = ['countries', 'detail'] as const;
const AUTH_ME_KEY = ['auth', 'me'] as const;
const DAILY_TODAY_KEY = ['daily', 'today'] as const;

export const queryKeys = {
  auth: {
    me: () => AUTH_ME_KEY,
  },
  daily: {
    today: () => DAILY_TODAY_KEY,
  },
  countries: {
    listPrefix: () => COUNTRIES_LIST_PREFIX,
    list: (q: Partial<CountriesListQuery> = {}) =>
      [
        ...COUNTRIES_LIST_PREFIX,
        q.continent ?? null,
        q.search ?? null,
        q.page ?? 1,
        q.limit ?? 50,
      ] as const,
    detailPrefix: () => COUNTRIES_DETAIL_PREFIX,
    detail: (idOrCode: string) => [...COUNTRIES_DETAIL_PREFIX, idOrCode] as const,
  },
} as const;
