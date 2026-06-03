// weekly_challenge_results — one scoring attempt per user per ISO week (Phase W).
// `week_id` is the same ISO year-week the leagues use. UNIQUE(user, week)
// enforces the once-per-week rule (a re-submit fails the insert). FK CASCADE on
// the user (Q-07 GDPR).

import { sql } from 'drizzle-orm';
import { check, integer, pgTable, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';
import { users } from './users.js';

export const weeklyChallengeResults = pgTable(
  'weekly_challenge_results',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    weekId: text('week_id').notNull(),
    score: integer('score').notNull(),
    totalQuestions: integer('total_questions').notNull(),
    xpEarned: integer('xp_earned').notNull(),
    completedAt: timestamp('completed_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique('weekly_challenge_results_user_week_uq').on(t.userId, t.weekId),
    check(
      'weekly_challenge_results_score_chk',
      sql`${t.score} >= 0 AND ${t.score} <= ${t.totalQuestions}`,
    ),
    check('weekly_challenge_results_xp_nonneg_chk', sql`${t.xpEarned} >= 0`),
  ],
);

export type WeeklyChallengeResultRow = typeof weeklyChallengeResults.$inferSelect;
export type NewWeeklyChallengeResultRow = typeof weeklyChallengeResults.$inferInsert;
