// Country lists, read from the content catalog.

import { useQuery } from '@tanstack/react-query';
import { listCountries, type CountriesListQuery, type CountriesListResponse } from '@wandolo/shared';
import { getCatalog } from '../../content/catalog';
import { queryKeys } from '../keys';

export function useCountriesList(query: Partial<CountriesListQuery> = {}, enabled = true) {
  return useQuery<CountriesListResponse>({
    queryKey: queryKeys.countries.list(query),
    queryFn: () => listCountries(getCatalog(), query),
    enabled,
  });
}

/** Every explorable country's ISO code — for the explore globe, which
 *  highlights and only navigates to these. */
export function useExplorableCountryCodes(enabled = true) {
  return useQuery<string[]>({
    queryKey: queryKeys.countries.allCodes(),
    queryFn: () => getCatalog().countries.filter((c) => c.isActive).map((c) => c.code),
    enabled,
  });
}
