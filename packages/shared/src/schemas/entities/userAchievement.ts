// UserAchievement Zod schemas — mirrors
// services/api/src/db/schema/userAchievements.ts. Composite PK (userId,
// achievementId); no separate `id` column.

import { z } from 'zod';

export const UserAchievementSchema = z.object({
  userId: z.string().uuid(),
  achievementId: z.string().uuid(),
  unlockedAt: z.date(),
});

export type UserAchievement = z.infer<typeof UserAchievementSchema>;

export const NewUserAchievementSchema = z.object({
  userId: z.string().uuid(),
  achievementId: z.string().uuid(),
  unlockedAt: z.date().optional(),
});

export type NewUserAchievement = z.infer<typeof NewUserAchievementSchema>;
