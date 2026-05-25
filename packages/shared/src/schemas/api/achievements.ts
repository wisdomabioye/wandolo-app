// /achievements endpoint contract. Per I-07.

import { z } from 'zod';
import { AchievementSchema } from '../entities/achievement';

export const ACHIEVEMENTS_PATHS = {
  list: '/achievements',
} as const;

export const AchievementWithStatusSchema = AchievementSchema.extend({
  unlocked: z.boolean(),
  unlockedAt: z.date().nullable(),
  /** 0..100, percent of the criteria threshold the user has met. */
  progress: z.number().int().min(0).max(100),
});
export type AchievementWithStatus = z.infer<typeof AchievementWithStatusSchema>;

export const AchievementsListResponseSchema = z.object({
  items: z.array(AchievementWithStatusSchema),
});
export type AchievementsListResponse = z.infer<typeof AchievementsListResponseSchema>;
