// This week's quiz and its one attempt.

import { useMutation, useQuery } from '@tanstack/react-query';
import {
  submitWeeklyChallenge,
  weeklyChallenge,
  type WeeklyChallengeResponse,
  type WeeklyChallengeSubmitRequest,
} from '@wandolo/shared';
import { getCatalog } from '../../content/catalog';
import { readProgress, useProgressStore } from '../../progress/store';
import { queryKeys } from '../keys';

export function useWeeklyChallenge() {
  return useQuery<WeeklyChallengeResponse>({
    queryKey: queryKeys.weeklyChallenge.current(),
    queryFn: () => weeklyChallenge(getCatalog(), readProgress(), new Date()),
  });
}

export function useSubmitWeeklyChallenge() {
  return useMutation({
    mutationFn: async (body: WeeklyChallengeSubmitRequest) =>
      useProgressStore
        .getState()
        .commit(submitWeeklyChallenge(getCatalog(), readProgress(), body, new Date())),
  });
}
