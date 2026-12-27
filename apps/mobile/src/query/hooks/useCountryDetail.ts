// One country plus the player's progress on it.

import { useQuery } from '@tanstack/react-query';
import { countryDetail, type CountryDetailResponse } from '@wandolo/shared';
import { getCatalog } from '../../content/catalog';
import { readProgress } from '../../progress/store';
import { queryKeys } from '../keys';

export function useCountryDetail(idOrCode: string, enabled = true) {
  return useQuery<CountryDetailResponse>({
    queryKey: queryKeys.countries.detail(idOrCode),
    queryFn: () => countryDetail(getCatalog(), readProgress(), idOrCode),
    enabled: enabled && idOrCode.length > 0,
  });
}
