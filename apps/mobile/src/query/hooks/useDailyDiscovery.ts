// Today's featured country, derived from the date.

import { useQuery } from '@tanstack/react-query';
import { dailyDiscovery, type DailyResponse } from '@wandolo/shared';
import { getCatalog } from '../../content/catalog';
import { readProgress } from '../../progress/store';
import { queryKeys } from '../keys';

export function useDailyDiscovery() {
  return useQuery<DailyResponse>({
    queryKey: queryKeys.daily.today(),
    queryFn: () => dailyDiscovery(getCatalog(), readProgress(), new Date()),
  });
}
