// users_deletion_log — Q-07 audit trail for account deletions.
//
// One row per delete event. The `users` row is SOFT-deleted (deletedAt set);
// this table holds the immutable audit log so retention / compliance can
// answer "who, when, how" even after a future hard-delete sweeps the user.
//
// FK on users is `ON DELETE SET NULL` so a future hard-delete keeps the
// audit row intact (loses only the back-pointer). RESTRICT would make
// hard-delete impossible; CASCADE would erase the audit trail.

import {
  pgTable,
  uuid,
  text,
  timestamp,
  index,
  check,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { users } from './users.js';

export const DELETION_TRIGGER = ['self', 'admin'] as const;
export type DeletionTrigger = (typeof DELETION_TRIGGER)[number];

const triggerList = sql.raw(
  DELETION_TRIGGER.map((t) => `'${t}'`).join(', '),
);

export const usersDeletionLog = pgTable(
  'users_deletion_log',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    triggeredBy: text('triggered_by').$type<DeletionTrigger>().notNull(),
    deletedAt: timestamp('deleted_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
  },
  (t) => [
    index('users_deletion_log_user_idx').on(t.userId),
    index('users_deletion_log_deleted_at_idx').on(sql`${t.deletedAt} DESC`),
    check(
      'users_deletion_log_triggered_by_chk',
      sql`${t.triggeredBy} IN (${triggerList})`,
    ),
  ],
);

export type UsersDeletionLog = typeof usersDeletionLog.$inferSelect;
export type NewUsersDeletionLog = typeof usersDeletionLog.$inferInsert;
