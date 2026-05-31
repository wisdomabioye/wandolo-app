// React Query hook for GET /progress/challenge-results. Per H-00.
//
// Token-required, like the other authed feeds. Invalidated by
// `useSubmitChallenge` so a freshly recorded attempt appears at the top.

import { useQuery } from '@tanstack/react-query';
import type { ChallengeResultsResponse } from '@wandolo/shared';
import { getRecentChallengeResults } from '../../api/progress';
import { readToken } from '../../auth/token';
import { queryKeys } from '../keys';

/** Mirrors the server's 30s cache — no point refetching faster. */
export const CHALLENGE_RESULTS_STALE_TIME_MS = 30 * 1000;

export function useRecentChallengeResults(enabled = true) {
  return useQuery<ChallengeResultsResponse>({
    queryKey: queryKeys.progress.challengeResults(),
    queryFn: async () => {
      const token = await readToken();
      if (!token) throw new Error('Not authenticated');
      return getRecentChallengeResults(token);
    },
    staleTime: CHALLENGE_RESULTS_STALE_TIME_MS,
    enabled,
  });
}
