// /leaderboard endpoint contract. Per J-01 + J-02.

import { z } from 'zod';

export const LEADERBOARD_PATHS = {
  list: '/leaderboard',
} as const;

// `global` is the all-time Redis board; `friends` ranks the caller among their
// accepted friends (Postgres-backed, J-02). A `continental` scope is deferred.
export const LEADERBOARD_SCOPES = ['global', 'friends'] as const;
export type LeaderboardScope = (typeof LEADERBOARD_SCOPES)[number];

export const LEADERBOARD_LIMIT_DEFAULT = 20;
export const LEADERBOARD_LIMIT_MAX = 100;

export const LeaderboardListQuerySchema = z.object({
  scope: z.enum(LEADERBOARD_SCOPES).default('global'),
  limit: z
    .coerce.number()
    .int()
    .min(1)
    .max(LEADERBOARD_LIMIT_MAX)
    .default(LEADERBOARD_LIMIT_DEFAULT),
});
export type LeaderboardListQuery = z.infer<typeof LeaderboardListQuerySchema>;

export const LeaderboardEntrySchema = z.object({
  rank: z.number().int().min(1),
  userId: z.string().uuid(),
  displayName: z.string(),
  xpTotal: z.number().int().min(0),
});
export type LeaderboardEntry = z.infer<typeof LeaderboardEntrySchema>;

export const LeaderboardListResponseSchema = z.object({
  scope: z.enum(LEADERBOARD_SCOPES),
  entries: z.array(LeaderboardEntrySchema),
  /** The caller's rank in the same scope. `null` when caller is anonymous,
   *  has no XP yet, or the board is empty. */
  caller: z
    .object({
      rank: z.number().int().min(1),
      xpTotal: z.number().int().min(0),
    })
    .nullable(),
});
export type LeaderboardListResponse = z.infer<typeof LeaderboardListResponseSchema>;
