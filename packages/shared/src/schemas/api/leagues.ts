// GET /leagues/me — the caller's current weekly league cohort + standings.
// Part of the gamification deepening (Duolingo-style leagues). Anonymous callers
// aren't placed in a league → the endpoint returns `data: null`.

import { z } from 'zod';
import { LEAGUE_DIVISIONS } from '../../leagues/divisions';

export const LEAGUES_PATHS = {
  me: '/leagues/me',
} as const;

export const LeagueMemberSchema = z.object({
  rank: z.number().int().min(1),
  userId: z.string().uuid(),
  displayName: z.string(),
  weeklyXp: z.number().int().min(0),
  /** True for the calling user's own row (UI highlight). */
  isMe: z.boolean(),
});
export type LeagueMember = z.infer<typeof LeagueMemberSchema>;

export const LeagueMeResponseSchema = z.object({
  /** ISO year-week, e.g. `2026-W22`. */
  weekId: z.string(),
  division: z.enum(LEAGUE_DIVISIONS),
  /** This cohort's standings, ranked by weekly XP desc. */
  members: z.array(LeagueMemberSchema),
  /** The caller's 1-based rank within the cohort. */
  myRank: z.number().int().min(1),
  /** Top N promote next reset (0 in the top division) — UI zone hint. */
  promoteCount: z.number().int().min(0),
  /** Bottom N relegate next reset (0 in the bottom division) — UI zone hint. */
  relegateCount: z.number().int().min(0),
});
export type LeagueMeResponse = z.infer<typeof LeagueMeResponseSchema>;
