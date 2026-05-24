// /progress request + response schemas. Per F-04.

import { z } from 'zod';
import { UserProgressSchema } from '../entities/userProgress';
import { AchievementSchema } from '../entities/achievement';

export const PROGRESS_PATHS = {
  explore: '/progress/explore',
} as const;

// ─── POST /progress/explore ────────────────────────────────────────────────

export const ExploreRequestSchema = z.object({
  /** Either a uuid (countries.id) or an ISO code; route handler resolves. */
  countryId: z.string().min(2).max(36),
  /** True when the client signals "all tabs viewed" — adds +5 XP first time. */
  completed: z.boolean().optional(),
});
export type ExploreRequest = z.infer<typeof ExploreRequestSchema>;

export const ExploreResponseSchema = z.object({
  /** XP awarded by this call (sum of explore + completion bonuses). */
  xpEarned: z.number().int().min(0),
  /** User's new cumulative XP after this call. */
  newXpTotal: z.number().int().min(0),
  /** Current level after the XP award. */
  newLevel: z.number().int().min(1),
  /** True iff this call crossed a level boundary. */
  leveledUp: z.boolean(),
  /** True iff the user's streak ticked (first action of a new calendar day). */
  streakUpdated: z.boolean(),
  /** User's current consecutive-day streak after this call. */
  currentStreak: z.number().int().min(0),
  /** Achievements unlocked by this call (may be empty). */
  unlockedAchievements: z.array(AchievementSchema),
  /** Latest progress row for this country (post-update). */
  progress: UserProgressSchema,
});
export type ExploreResponse = z.infer<typeof ExploreResponseSchema>;
