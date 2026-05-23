// challenge_results — per build-stages/B.md §B-06 + 03-ARCH §3.
// Append-only log of every completed challenge attempt.
//
// Cross-doc reconciliation:
//   - `score`/`totalQuestions`: B.md = smallint, arch doc = integer. smallint
//     wins (max realistic score is ~10; saves 6 bytes/row × 50M rows ≈ 300 MB
//     at full scale).
//   - `questionIdsSeen` is a B-06 doc-patch addition for H-01 no-repeat memory.
//     Stored as jsonb<string[]> of question UUIDs. See open_issues.md OI-18
//     (orphan IDs accepted as design tradeoff) and OI-19 (H-01 aggregation
//     cost ceiling).
//
// Largest table in the schema at full V1+V2 scale (50M rows projected).
// Two indexes serve the only V1 query patterns:
//   - (userId, completedAt DESC) — H-00 recent-results feed
//   - (countryId) — country-stats / "how hard is Japan really?"
// Both query-pattern-aligned; neither redundant.
//
// Defense-in-depth CHECKs (Zod in B-08 is primary):
//   - score >= 0 AND score <= total_questions
//   - total_questions > 0
//   - time_seconds >= 0
//   - xp_earned >= 0
//   - jsonb_array_length(question_ids_seen) = total_questions
//     (catches app-layer counter bugs at INSERT)
//
// No `$onUpdate` — challenge results are immutable events.

import { sql } from 'drizzle-orm';
import {
  pgTable,
  uuid,
  integer,
  smallint,
  timestamp,
  jsonb,
  index,
  check,
} from 'drizzle-orm/pg-core';
import { users } from './users.js';
import { countries } from './countries.js';

export const challengeResults = pgTable(
  'challenge_results',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    countryId: uuid('country_id')
      .notNull()
      .references(() => countries.id, { onDelete: 'restrict' }),

    score: smallint('score').notNull(),
    totalQuestions: smallint('total_questions').notNull(),
    timeSeconds: integer('time_seconds').notNull(),
    xpEarned: integer('xp_earned').notNull(),
    questionIdsSeen: jsonb('question_ids_seen').$type<string[]>().notNull(),

    completedAt: timestamp('completed_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index('challenge_results_user_completed_idx').on(
      t.userId,
      sql`${t.completedAt} DESC`,
    ),
    index('challenge_results_country_idx').on(t.countryId),

    check('challenge_results_score_nonneg_chk', sql`${t.score} >= 0`),
    check(
      'challenge_results_total_questions_pos_chk',
      sql`${t.totalQuestions} > 0`,
    ),
    check(
      'challenge_results_score_le_total_chk',
      sql`${t.score} <= ${t.totalQuestions}`,
    ),
    check('challenge_results_time_nonneg_chk', sql`${t.timeSeconds} >= 0`),
    check('challenge_results_xp_nonneg_chk', sql`${t.xpEarned} >= 0`),
    check(
      'challenge_results_question_ids_count_chk',
      sql`jsonb_array_length(${t.questionIdsSeen}) = ${t.totalQuestions}`,
    ),
  ],
);

export type ChallengeResult = typeof challengeResults.$inferSelect;
export type NewChallengeResult = typeof challengeResults.$inferInsert;
