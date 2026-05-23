// user_progress_visits — append-only log of every country exploration event.
//
// Why a separate table (vs storing visit count + lastVisitedAt only on
// user_progress): keeps the door open for future per-visit features (visit
// streaks, "you visited Brazil 5 times this month", weekly active explorers)
// without a painful refactor. The composite UNIQUE(userId, countryId) on
// user_progress would otherwise block any per-visit history later.
//
// Cascade chain: deleting a user CASCADEs to user_progress, which CASCADEs
// to visits. Postgres applies CASCADE transitively, so the 2-hop chain works.
// Country deletion is RESTRICTed at user_progress, so visits are never
// orphaned via the country path.
//
// Deliberately bare-bones: aggregates (count, lastVisitedAt) live on the
// parent. This row is pure event.

import {
  pgTable,
  uuid,
  timestamp,
  index,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { userProgress } from './userProgress.js';

export const userProgressVisits = pgTable(
  'user_progress_visits',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userProgressId: uuid('user_progress_id')
      .notNull()
      .references(() => userProgress.id, { onDelete: 'cascade' }),
    visitedAt: timestamp('visited_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    // Per-user-progress visit history, newest first.
    index('user_progress_visits_progress_visited_idx').on(
      t.userProgressId,
      sql`${t.visitedAt} DESC`,
    ),
  ],
);

export type UserProgressVisit = typeof userProgressVisits.$inferSelect;
export type NewUserProgressVisit = typeof userProgressVisits.$inferInsert;
