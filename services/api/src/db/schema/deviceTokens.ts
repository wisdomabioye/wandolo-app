// device_tokens — Expo push tokens for reaching a user's devices (Phase T).
// One row per device token (UNIQUE) — registering re-assigns the token to the
// current user (devices change hands), which the upsert in services/push.ts
// targets. A user may have many devices. FK CASCADE on the user (Q-07 GDPR).

import { sql } from 'drizzle-orm';
import { check, index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { PUSH_PLATFORMS } from '@wandolo/shared';
import { users } from './users.js';

const platformList = sql.raw(PUSH_PLATFORMS.map((p) => `'${p}'`).join(', '));

export const deviceTokens = pgTable(
  'device_tokens',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    token: text('token').notNull().unique(),
    platform: text('platform').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('device_tokens_user_idx').on(t.userId),
    check('device_tokens_platform_chk', sql`${t.platform} IN (${platformList})`),
  ],
);

export type DeviceToken = typeof deviceTokens.$inferSelect;
export type NewDeviceToken = typeof deviceTokens.$inferInsert;
