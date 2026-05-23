// user_progress — per 03-ARCHITECTURE.md §3 User Progress + build-stages/B.md
// §B-04, extended with the visit-history split (see ./userProgressVisits.ts).
//
// Deliberate deviations from spec, locked in for V1:
//   - `exploredAt` → `firstExploredAt`. Honest naming: the spec column was
//     "when did you first explore", but with the visit-history split it would
//     be ambiguous next to per-visit timestamps. No call sites exist yet, so
//     the rename costs nothing.
//   - `lastVisitedAt` (new, denormalized): MAX(visits.visitedAt) for the
//     parent row. Maintained on every visit INSERT so "Your Journey" reads
//     stay index-only and never aggregate. Source of truth = visits log.
//   - `lastChallengeAt` (new): captures when the last challenge attempt
//     happened. Deferring this would mean losing the data forever (no
//     backfill from `updatedAt` is honest, since updatedAt advances on any
//     update).
//
// FK delete behavior:
//   - userId  ON DELETE CASCADE   — Q-07 GDPR right-to-be-forgotten
//   - countryId ON DELETE RESTRICT — catalog data; deletion must be
//     deliberate. Blocking it surfaces orphaning attempts at the DB layer.
//
// Defense-in-depth integrity (Zod in B-08 is primary):
//   - CHECK challenge_best_score >= 0
//   - CHECK challenge_attempts   >= 0
// `journalNote` length is not CHECK'd at DB — it's a tunable product param
// (V2 might raise the cap), so Zod owns it.

import { sql } from 'drizzle-orm';
import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  index,
  uniqueIndex,
  check,
} from 'drizzle-orm/pg-core';
import { users } from './users.js';
import { countries } from './countries.js';

export const userProgress = pgTable(
  'user_progress',
  {
    id: uuid('id').primaryKey().defaultRandom(),

    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    countryId: uuid('country_id')
      .notNull()
      .references(() => countries.id, { onDelete: 'restrict' }),

    // First exploration timestamp. Set on row creation, never updated.
    firstExploredAt: timestamp('first_explored_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    // Denormalized aggregate: MAX(visits.visitedAt). App write rule (enforced
    // by the F-09/F-10 helper, not by a trigger):
    //   - On first explore: INSERT user_progress + INSERT visits (one row),
    //     both within a single transaction.
    //   - On subsequent explore: INSERT visits, then UPDATE user_progress
    //     SET last_visited_at = excluded.visited_at.
    lastVisitedAt: timestamp('last_visited_at', { withTimezone: true })
      .notNull()
      .defaultNow(),

    // "All country-detail tabs viewed" per F-10. Snapshot-at-write: if V2
    // adds a new tab, existing rows may be lying. See open_issues.md OI-17.
    completed: boolean('completed').notNull().default(false),

    // Challenge. `challengeAttempted` is redundant with `challengeAttempts > 0`
    // but spec keeps it for read simplicity (single boolean filter).
    challengeAttempted: boolean('challenge_attempted').notNull().default(false),
    challengeBestScore: integer('challenge_best_score'),
    challengeAttempts: integer('challenge_attempts').notNull().default(0),
    lastChallengeAt: timestamp('last_challenge_at', { withTimezone: true }),

    // Journal (per B.md §B-04 inline fields).
    savedToJournal: boolean('saved_to_journal').notNull().default(false),
    journalNote: text('journal_note'),
    journalSavedAt: timestamp('journal_saved_at', { withTimezone: true }),

    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => sql`now()`),
  },
  (t) => [
    // One summary row per (user, country) pair. Visit log handles repeats.
    uniqueIndex('user_progress_user_country_uniq').on(t.userId, t.countryId),

    // "Your Journey" reverse-chronological feed.
    index('user_progress_user_last_visited_idx').on(
      t.userId,
      sql`${t.lastVisitedAt} DESC`,
    ),
    // Country-popularity / "who explored Japan" reads. The composite unique
    // above doesn't help here because countryId is its non-leftmost column.
    index('user_progress_country_idx').on(t.countryId),
    // Journal view — partial index keeps it small (most rows aren't saved).
    // Column list is just `userId`; the WHERE predicate already restricts to
    // savedToJournal=true so including the bool in the index keys is wasted.
    index('user_progress_user_journal_idx')
      .on(t.userId)
      .where(sql`${t.savedToJournal} = true`),

    check(
      'user_progress_best_score_nonneg_chk',
      sql`${t.challengeBestScore} IS NULL OR ${t.challengeBestScore} >= 0`,
    ),
    check(
      'user_progress_attempts_nonneg_chk',
      sql`${t.challengeAttempts} >= 0`,
    ),
  ],
);

export type UserProgress = typeof userProgress.$inferSelect;
export type NewUserProgress = typeof userProgress.$inferInsert;
