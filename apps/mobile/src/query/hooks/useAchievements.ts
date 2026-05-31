// React Query hook for GET /achievements. Per I-07 + I-10.

import { useQuery } from '@tanstack/react-query';
import type { AchievementsListResponse } from '@wandolo/shared';
import { getAchievements } from '../../api/achievements';
import { readToken } from '../../auth/token';
import { queryKeys } from '../keys';

export const ACHIEVEMENTS_STALE_TIME_MS = 5 * 60_000;

export function useAchievements(enabled = true) {
  return useQuery<AchievementsListResponse>({
    queryKey: queryKeys.achievements.list(),
    queryFn: async () => {
      const token = await readToken();
      if (!token) throw new Error('Not authenticated');
      return getAchievements(token);
    },
    staleTime: ACHIEVEMENTS_STALE_TIME_MS,
    enabled,
  });
}
