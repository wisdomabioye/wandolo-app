// league_memberships — weekly competitive-ladder membership (gamification
// deepening). One row per (user, ISO-week): the user's division that week, the
// cohort they compete in, and their TRUE weekly XP (sum of deltas earned that
// week — NOT the leaderboard's lifetime-XP score, which would let high-level
// users dominate regardless of activity).
//
// `division` is constrained by CHECK from the shared `LEAGUE_DIVISIONS` enum
// (same pattern as countries.continent) so a change shows up in the next
// `db:generate` diff, not at runtime. Cohorts group ≤ LEAGUE_CONFIG.cohortSize
// members of the same (week, division). The weekly cron resolves promotions/
// relegations and writes next week's rows.
//
// FK: userId ON DELETE CASCADE (Q-07 GDPR — membership is per-user history).

import { sql } from 'drizzle-orm';
import { check, index, integer, pgTable, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';
import { LEAGUE_DIVISIONS } from '@wandolo/shared';
import { users } from './users.js';

const divisionList = sql.raw(LEAGUE_DIVISIONS.map((d) => `'${d}'`).join(', '));

export const leagueMemberships = pgTable(
  'league_memberships',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** ISO year-week, e.g. `2026-W22`. */
    weekId: text('week_id').notNull(),
    division: text('division').notNull(),
    /** Groups ≤ cohortSize members of the same (weekId, division). */
    cohortId: uuid('cohort_id').notNull(),
    /** Sum of XP deltas earned during this week (true weekly effort). */
    weeklyXp: integer('weekly_xp').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // One membership per user per week (upsert target for recordLeagueXp).
    unique('league_memberships_user_week_uq').on(t.userId, t.weekId),
    // Cohort standings lookup (GET /leagues/me) + per-cohort resolution.
    index('league_memberships_cohort_idx').on(t.weekId, t.division, t.cohortId),
    check('league_memberships_division_chk', sql`${t.division} IN (${divisionList})`),
    check('league_memberships_weekly_xp_nonneg_chk', sql`${t.weeklyXp} >= 0`),
  ],
);

export type LeagueMembership = typeof leagueMemberships.$inferSelect;
export type NewLeagueMembership = typeof leagueMemberships.$inferInsert;
