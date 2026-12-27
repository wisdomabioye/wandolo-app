// Every achievement with the player's unlock state.

import { useQuery } from '@tanstack/react-query';
import { listAchievements, type AchievementsListResponse } from '@wandolo/shared';
import { getCatalog } from '../../content/catalog';
import { readProgress } from '../../progress/store';
import { queryKeys } from '../keys';

export function useAchievements() {
  return useQuery<AchievementsListResponse>({
    queryKey: queryKeys.achievements.list(),
    queryFn: () => listAchievements(getCatalog(), readProgress(), new Date()),
  });
}
