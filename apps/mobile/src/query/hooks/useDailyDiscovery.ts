// React Query hook for /daily. Per F-06 spec.
//
// staleTime = 6h — the server rotates the daily card at UTC midnight and
// caches 48h, so a 6h client stale window keeps cold-start renders snappy
// without serving yesterday's card after the cutover.

import { useQuery } from '@tanstack/react-query';
import type { DailyResponse } from '@wandolo/shared';
import { getDailyDiscovery } from '../../api/daily';
import { readToken } from '../../auth/token';
import { queryKeys } from '../keys';

export const DAILY_STALE_TIME_MS = 6 * 60 * 60_000;

export function useDailyDiscovery() {
  return useQuery<DailyResponse>({
    queryKey: queryKeys.daily.today(),
    queryFn: async () => {
      const token = await readToken();
      return getDailyDiscovery(token ?? undefined);
    },
    staleTime: DAILY_STALE_TIME_MS,
  });
}
