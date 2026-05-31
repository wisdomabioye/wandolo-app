// React Query hook for /countries/:id. Per F-03 backend contract.
//
// Token is read at queryFn time from expo-secure-store so the user-progress
// overlay is included whenever a session exists.

import { useQuery } from '@tanstack/react-query';
import type { CountryDetailResponse } from '@wandolo/shared';
import { getCountryDetail } from '../../api/countries';
import { readToken } from '../../auth/token';
import { queryKeys } from '../keys';

export const COUNTRY_DETAIL_STALE_TIME_MS = 5 * 60_000;

export function useCountryDetail(idOrCode: string, enabled = true) {
  return useQuery<CountryDetailResponse>({
    queryKey: queryKeys.countries.detail(idOrCode),
    queryFn: async () => {
      const token = await readToken();
      return getCountryDetail(idOrCode, token ?? undefined);
    },
    staleTime: COUNTRY_DETAIL_STALE_TIME_MS,
    enabled: enabled && idOrCode.length > 0,
  });
}
