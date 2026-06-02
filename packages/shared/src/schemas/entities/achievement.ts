// Achievement Zod schemas — mirrors services/api/src/db/schema/achievements.ts.
// `AchievementCriteriaSchema` is the discriminated-union counterpart of the
// `AchievementCriteria` type in @wandolo/shared/types/achievement.ts.

import { z } from 'zod';
import { ACHIEVEMENT_CATEGORIES } from '../../enums/achievement-category';
import { ACHIEVEMENT_TIERS } from '../../enums/achievement-tier';
import { CONTINENTS } from '../../enums/continent';

// Discriminated union: TypeScript narrows by `type` at use site.
export const AchievementCriteriaSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('countries_explored'), threshold: z.number().int() }),
  z.object({ type: z.literal('challenges_completed'), threshold: z.number().int() }),
  z.object({ type: z.literal('perfect_scores'), threshold: z.number().int() }),
  z.object({ type: z.literal('streak_days'), threshold: z.number().int() }),
  z.object({ type: z.literal('continents_touched'), threshold: z.number().int() }),
  z.object({ type: z.literal('continent_complete'), continent: z.enum(CONTINENTS) }),
  z.object({ type: z.literal('stars_earned'), threshold: z.number().int() }),
  z.object({ type: z.literal('countries_mastered'), threshold: z.number().int() }),
  z.object({ type: z.literal('custom'), customCheck: z.string() }),
]);

export const AchievementSchema = z.object({
  id: z.string().uuid(),
  slug: z.string().regex(/^[a-z0-9_-]+$/),
  title: z.string(),
  description: z.string(),
  iconUrl: z.string().nullable(),
  xpReward: z.number().int().min(0),
  criteria: AchievementCriteriaSchema,
  category: z.enum(ACHIEVEMENT_CATEGORIES),
  tier: z.enum(ACHIEVEMENT_TIERS),
  isSecret: z.boolean(),
  sortOrder: z.number().int(),
  createdAt: z.date(),
});

export type Achievement = z.infer<typeof AchievementSchema>;

export const NewAchievementSchema = z.object({
  id: z.string().uuid().optional(),
  slug: z.string().regex(/^[a-z0-9_-]+$/),
  title: z.string(),
  description: z.string(),
  iconUrl: z.string().nullish(),
  xpReward: z.number().int().min(0).optional(),
  criteria: AchievementCriteriaSchema,
  category: z.enum(ACHIEVEMENT_CATEGORIES),
  tier: z.enum(ACHIEVEMENT_TIERS).optional(),
  isSecret: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
  createdAt: z.date().optional(),
});

export type NewAchievement = z.infer<typeof NewAchievementSchema>;
