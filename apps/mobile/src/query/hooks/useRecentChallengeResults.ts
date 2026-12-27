// Newest challenge attempts for the Challenge tab.

import { useQuery } from '@tanstack/react-query';
import { recentChallengeResults, type ChallengeResultsResponse } from '@wandolo/shared';
import { getCatalog } from '../../content/catalog';
import { readProgress } from '../../progress/store';
import { queryKeys } from '../keys';

export function useRecentChallengeResults() {
  return useQuery<ChallengeResultsResponse>({
    queryKey: queryKeys.progress.challengeResults(),
    queryFn: () => recentChallengeResults(getCatalog(), readProgress()),
  });
}
