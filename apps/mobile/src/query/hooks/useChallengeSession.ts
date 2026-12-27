// Challenge session hooks. Per H-01 + H-02.
//
// `useStartChallenge` is a mutation (not a query) because every call picks a
// fresh set of questions — it must NOT be cached. `useSubmitChallenge` scores
// the answers and keeps the result in the React Query cache for the review screen.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  countryLevels,
  countryMastery,
  findSession,
  startChallenge,
  submitChallenge,
  type ChallengeLevel,
  type ChallengeResponse,
  type ChallengeSubmitRequest,
  type ChallengeSubmitResponse,
} from '@wandolo/shared';
import { getCatalog } from '../../content/catalog';
import { readProgress, useProgressStore } from '../../progress/store';
import { useToastStore } from '../../stores/toast';
import { queryKeys } from '../keys';

/** What the intro screen shows before a session starts. */
export function useSessionInfo(ref: string) {
  return useQuery({
    queryKey: queryKeys.challenge.session(ref),
    queryFn: () => {
      const catalog = getCatalog();
      const state = readProgress();
      const session = findSession(catalog, ref);
      if (session.kind !== 'country') {
        const title = session.kind === 'review' ? 'Review' : `${session.title} practice`;
        return { title, levels: [], mastery: null };
      }
      return {
        title: session.country.name,
        levels: countryLevels(catalog, state, ref),
        mastery: countryMastery(catalog, state, session.country.id),
      };
    },
  });
}

export function useStartChallenge() {
  return useMutation<ChallengeResponse, Error, { countryRef: string; level: ChallengeLevel }>({
    mutationFn: async ({ countryRef, level }) =>
      startChallenge(getCatalog(), readProgress(), countryRef, { level }),
  });
}

export function useSubmitChallenge() {
  const qc = useQueryClient();
  const push = useToastStore((s) => s.push);
  return useMutation<
    ChallengeSubmitResponse,
    Error,
    { countryRef: string; body: ChallengeSubmitRequest & { level: ChallengeLevel } }
  >({
    mutationFn: async ({ countryRef, body }) =>
      useProgressStore
        .getState()
        .commit(submitChallenge(getCatalog(), readProgress(), countryRef, body, new Date())),
    onSuccess: (data, variables) => {
      qc.setQueryData(queryKeys.challenge.submission(variables.countryRef), data);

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
