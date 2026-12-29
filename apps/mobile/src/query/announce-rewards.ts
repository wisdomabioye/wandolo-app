// The toasts for what an action unlocked.

import type { Achievement } from '@wandolo/shared';
import { useToastStore } from '../stores/toast';

export function announceRewards({
  leveledUp,
  newLevel,
  unlockedAchievements = [],
}: {
  leveledUp: boolean;
  newLevel: number;
  unlockedAchievements?: readonly Achievement[];
}): void {
  const { push } = useToastStore.getState();
  if (leveledUp) push({ message: `Level up! You're level ${newLevel}`, tone: 'level-up' });
  for (const a of unlockedAchievements) {
    push({ message: `Achievement unlocked: ${a.title}`, tone: 'achievement' });
  }
}
