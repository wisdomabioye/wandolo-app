// XP, level, streak and totals.

import { useQuery } from '@tanstack/react-query';
import { progressStats, type ProgressStatsResponse } from '@wandolo/shared';
import { getCatalog } from '../../content/catalog';
import { readProgress } from '../../progress/store';
import { queryKeys } from '../keys';

export function useProgressStats() {
  return useQuery<ProgressStatsResponse>({
    queryKey: queryKeys.progress.stats(),
    queryFn: () => progressStats(getCatalog(), readProgress(), new Date()),
  });
}
