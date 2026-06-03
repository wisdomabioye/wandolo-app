// React Query hook for /countries (paged list). Per F-02 backend contract.
// Used by F-07 (continent grid → /continent/[name]) and F-08 (search).

import { useQuery } from '@tanstack/react-query';
import type { CountriesListQuery, CountriesListResponse } from '@wandolo/shared';
import { getCountriesList } from '../../api/countries';
import { fetchAllPages } from '../../lib/paginate';
import { queryKeys } from '../keys';

export const COUNTRIES_LIST_STALE_TIME_MS = 5 * 60_000;

export function useCountriesList(query: Partial<CountriesListQuery> = {}, enabled = true) {
  return useQuery<CountriesListResponse>({
    queryKey: queryKeys.countries.list(query),
    queryFn: () => getCountriesList(query),
    staleTime: COUNTRIES_LIST_STALE_TIME_MS,
    enabled,
  });
}

/** Every explorable (seeded + active) country's ISO code, all pages aggregated —
 *  for the explore globe, which highlights + only navigates to these. */
export function useExplorableCountryCodes(enabled = true) {
  return useQuery<string[]>({
    queryKey: queryKeys.countries.allCodes(),
    queryFn: async () => {
      const items = await fetchAllPages((page, limit) => getCountriesList({ page, limit }));
      return items.map((country) => country.code);
    },
    staleTime: COUNTRIES_LIST_STALE_TIME_MS,
    enabled,
  });
}
