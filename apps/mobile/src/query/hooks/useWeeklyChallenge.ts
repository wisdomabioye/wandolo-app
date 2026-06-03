// Weekly challenge data + submit (Phase W). One query for the current week;
// submitting invalidates it so the screen flips to the completed state.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { WeeklyChallengeResponse, WeeklyChallengeSubmitRequest } from '@wandolo/shared';
import { getWeeklyChallenge, submitWeeklyChallenge } from '../../api/weekly-challenge';
import { readToken } from '../../auth/token';
import { queryKeys } from '../keys';

export const WEEKLY_CHALLENGE_STALE_TIME_MS = 5 * 60_000;

async function requireToken(): Promise<string> {
  const token = await readToken();
  if (!token) throw new Error('Not authenticated');
  return token;
}

export function useWeeklyChallenge(enabled = true) {
  return useQuery<WeeklyChallengeResponse>({
    queryKey: queryKeys.weeklyChallenge.current(),
    queryFn: async () => getWeeklyChallenge(await requireToken()),
    staleTime: WEEKLY_CHALLENGE_STALE_TIME_MS,
    enabled,
  });
}

export function useSubmitWeeklyChallenge() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: WeeklyChallengeSubmitRequest) =>
      submitWeeklyChallenge(await requireToken(), body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.weeklyChallenge.current() });
      void qc.invalidateQueries({ queryKey: queryKeys.leagues.me() });
    },
  });
}
