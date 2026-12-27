// Record an exploration and toast what it earned.

import { useMutation } from '@tanstack/react-query';
import { explore, type ExploreRequest, type ExploreResponse } from '@wandolo/shared';
import { getCatalog } from '../../content/catalog';
import { readProgress, useProgressStore } from '../../progress/store';
import { useToastStore } from '../../stores/toast';

export function useExploreCountry() {
  const push = useToastStore((s) => s.push);
  return useMutation<ExploreResponse, Error, ExploreRequest>({
    mutationFn: async (body) =>
      useProgressStore.getState().commit(explore(getCatalog(), readProgress(), body, new Date())),
    onSuccess: (data) => {
      if (data.xpEarned > 0) {
        push({ message: `+${data.xpEarned} XP`, tone: 'xp' });
      }
      if (data.leveledUp) {
        push({ message: `Level up! You're level ${data.newLevel}`, tone: 'level-up' });
      }
      for (const a of data.unlockedAchievements) {
        push({ message: `Achievement unlocked: ${a.title}`, tone: 'achievement' });
      }
    },
  });
}
