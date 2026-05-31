// React Query mutation hook for POST /progress/explore. Per F-04 contract.
//
// On success: invalidates detail/me/stats caches, then pushes XP + level-up
// toasts (I-08/I-09) and an `achievement_unlocked` toast per unlocked badge.

import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { ExploreRequest, ExploreResponse } from '@wandolo/shared';
import { postExplore } from '../../api/progress';
import { readToken } from '../../auth/token';
import { fireOutcomeTriggers } from '../../auth/signInPromptTriggers';
import { useToastStore } from '../../stores/toast';
import { queryKeys } from '../keys';

export function useExploreCountry() {
  const qc = useQueryClient();
  const push = useToastStore((s) => s.push);
  return useMutation<ExploreResponse, Error, ExploreRequest>({
    mutationFn: async (body) => {
      const token = await readToken();
      if (!token) throw new Error('Not authenticated');
      return postExplore(token, body);
    },
    onSuccess: (data) => {
      void qc.invalidateQueries({ queryKey: queryKeys.countries.detailPrefix() });
      void qc.invalidateQueries({ queryKey: queryKeys.auth.me() });
      void qc.invalidateQueries({ queryKey: queryKeys.progress.stats() });
      void qc.invalidateQueries({ queryKey: queryKeys.achievements.list() });

      if (data.xpEarned > 0) {
        push({ message: `+${data.xpEarned} XP`, tone: 'xp' });
      }
      if (data.leveledUp) {
        push({ message: `Level up! You're level ${data.newLevel}`, tone: 'level-up' });
      }
      for (const a of data.unlockedAchievements) {
        push({ message: `Achievement unlocked: ${a.title}`, tone: 'achievement' });
      }

      // Ambient sign-in prompt — `requestPrompt` no-ops for non-anonymous
      // users and respects cooldown, so this is safe on every success.
      fireOutcomeTriggers({
        leveledUp: data.leveledUp,
        newLevel: data.newLevel,
        streakUpdated: data.streakUpdated,
        currentStreak: data.currentStreak,
      });
    },
  });
}
