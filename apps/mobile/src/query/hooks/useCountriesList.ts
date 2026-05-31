// React Query hook for /countries (paged list). Per F-02 backend contract.
// Used by F-07 (continent grid → /continent/[name]) and F-08 (search).

import { useQuery } from '@tanstack/react-query';
import type { CountriesListQuery, CountriesListResponse } from '@wandolo/shared';
import { getCountriesList } from '../../api/countries';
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
