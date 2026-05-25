// path_completions — per L-04. One row per (user, completed path). Composite
// unique enforces idempotency: re-checking completion never double-awards.
//
// CASCADE on user delete (Q-07 GDPR); RESTRICT on path delete (catalog data;
// admin must clear unlocks before retiring a path).

import {
  pgTable,
  uuid,
  timestamp,
  index,
  primaryKey,
} from 'drizzle-orm/pg-core';
import { users } from './users.js';
import { learningPaths } from './learningPaths.js';

export const pathCompletions = pgTable(
  'path_completions',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    pathId: uuid('path_id')
      .notNull()
      .references(() => learningPaths.id, { onDelete: 'restrict' }),
    completedAt: timestamp('completed_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.pathId] }),
    // Allows "who completed path X" queries without scanning the PK from the right.
    index('path_completions_path_idx').on(t.pathId),
  ],
);

export type PathCompletion = typeof pathCompletions.$inferSelect;
export type NewPathCompletion = typeof pathCompletions.$inferInsert;
