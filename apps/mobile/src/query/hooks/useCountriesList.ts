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
