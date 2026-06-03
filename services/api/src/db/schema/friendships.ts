// friendships — canonical unordered-pair friend relationships (Phase V social).
//
// One row per relationship. The two users are stored SORTED (`user_a < user_b`,
// a CHECK), so a pair can never be duplicated as A→B vs B→A — enforced by a
// plain UNIQUE(user_a, user_b) (no expression index needed). `requested_by`
// records who sent the request (the direction for a pending request) and is
// CHECK-constrained to be one of the pair. status pending|accepted; decline /
// cancel / remove simply DELETE the row.
//
// FK: both user columns ON DELETE CASCADE (Q-07 GDPR — a deleted user's
// relationships go with them). `requested_by` needs no own FK — integrity comes
// transitively via the CHECK (it must equal user_a or user_b).

import { sql } from 'drizzle-orm';
import { check, index, pgTable, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';
import { FRIENDSHIP_STATUSES } from '@wandolo/shared';
import { users } from './users.js';

const statusList = sql.raw(FRIENDSHIP_STATUSES.map((s) => `'${s}'`).join(', '));

export const friendships = pgTable(
  'friendships',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userA: uuid('user_a')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    userB: uuid('user_b')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** Which of the pair sent the request — gives a pending request its direction. */
    requestedBy: uuid('requested_by').notNull(),
    status: text('status').notNull().default('pending'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    respondedAt: timestamp('responded_at', { withTimezone: true }),
  },
  (t) => [
    unique('friendships_pair_uq').on(t.userA, t.userB),
    index('friendships_user_a_idx').on(t.userA),
    index('friendships_user_b_idx').on(t.userB),
    // Canonical ordering — also forbids self-friendship (a < a is false).
    check('friendships_ordered_chk', sql`${t.userA} < ${t.userB}`),
    check('friendships_requester_member_chk', sql`${t.requestedBy} IN (${t.userA}, ${t.userB})`),
    check('friendships_status_chk', sql`${t.status} IN (${statusList})`),
  ],
);

export type Friendship = typeof friendships.$inferSelect;
export type NewFriendship = typeof friendships.$inferInsert;
