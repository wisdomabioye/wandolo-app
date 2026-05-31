// React Query hook for GET /leaderboard. Per J-02.

import { useQuery } from '@tanstack/react-query';
import type { LeaderboardListResponse, LeaderboardScope } from '@wandolo/shared';
import { getLeaderboard } from '../../api/leaderboard';
import { readToken } from '../../auth/token';
import { queryKeys } from '../keys';

export const LEADERBOARD_STALE_TIME_MS = 30_000;

export function useLeaderboard(scope: LeaderboardScope, limit = 20, enabled = true) {
  return useQuery<LeaderboardListResponse>({
    queryKey: queryKeys.leaderboard.list(scope, limit),
    queryFn: async () => {
      const token = await readToken();
      if (!token) throw new Error('Not authenticated');
      return getLeaderboard(token, { scope, limit });
    },
    staleTime: LEADERBOARD_STALE_TIME_MS,
    enabled,
  });
}
