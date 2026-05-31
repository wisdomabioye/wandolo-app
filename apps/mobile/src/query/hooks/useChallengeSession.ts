// Challenge session hooks. Per H-01 + H-02 backend contracts.
//
// `useStartChallenge` is a mutation (not a query) because the server returns
// fresh, anti-cheat-tracked questions on every call — we must NOT cache it.
// `useSubmitChallenge` POSTs the collected answers and seeds the result into
// the React Query cache so the review screen can read it back without re-network.

import { useMutation, useQueryClient } from '@tanstack/react-query';
import type {
  ChallengeResponse,
  ChallengeSubmitRequest,
  ChallengeSubmitResponse,
} from '@wandolo/shared';
import { getChallenge, submitChallenge } from '../../api/challenge';
import { readToken } from '../../auth/token';
import { useToastStore } from '../../stores/toast';
import { queryKeys } from '../keys';

export function useStartChallenge() {
  return useMutation<ChallengeResponse, Error, { countryRef: string }>({
    mutationFn: async ({ countryRef }) => {
      const token = await readToken();
      if (!token) throw new Error('Not authenticated');
      return getChallenge(token, countryRef);
    },
  });
}

export function useSubmitChallenge() {
  const qc = useQueryClient();
  const push = useToastStore((s) => s.push);
  return useMutation<
    ChallengeSubmitResponse,
    Error,
    { countryRef: string; body: ChallengeSubmitRequest }
  >({
    mutationFn: async ({ countryRef, body }) => {
      const token = await readToken();
      if (!token) throw new Error('Not authenticated');
      return submitChallenge(token, countryRef, body);
    },
    onSuccess: (data, variables) => {
      qc.setQueryData(queryKeys.challenge.submission(variables.countryRef), data);
      void qc.invalidateQueries({ queryKey: queryKeys.progress.stats() });
      void qc.invalidateQueries({ queryKey: queryKeys.progress.challengeResults() });
      void qc.invalidateQueries({ queryKey: queryKeys.auth.me() });
      void qc.invalidateQueries({ queryKey: queryKeys.countries.detailPrefix() });
      void qc.invalidateQueries({ queryKey: queryKeys.achievements.list() });

      // Per H-08 spec: XP is visible on the result screen — we DON'T fire an
      // XP toast for challenge submit (would double-up). But level-up +
      // achievement modals/toasts still fire.
      if (data.leveledUp) {
        push({ message: `Level up! You're level ${data.newLevel}`, tone: 'level-up' });
      }
      for (const a of data.unlockedAchievements) {
        push({ message: `Achievement unlocked: ${a.title}`, tone: 'achievement' });
      }
    },
  });
}

/** Sync read of the most recent submit response for a country. */
export function readChallengeResultFromCache(
  qc: ReturnType<typeof useQueryClient>,
  countryRef: string,
): ChallengeSubmitResponse | undefined {
  return qc.getQueryData<ChallengeSubmitResponse>(
    queryKeys.challenge.submission(countryRef),
  );
}

/** Drop the cached submit response — call when leaving the review screen. */
export function clearChallengeResultFromCache(
  qc: ReturnType<typeof useQueryClient>,
  countryRef: string,
): void {
  qc.removeQueries({ queryKey: queryKeys.challenge.submission(countryRef) });
}
