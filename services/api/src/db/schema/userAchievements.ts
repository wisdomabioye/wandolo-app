// user_achievements — per 03-ARCHITECTURE.md §3 + build-stages/B.md §B-05.
// Append-only junction recording which user has unlocked which achievement.
//
// PK is composite (userId, achievementId): prevents duplicate unlocks AND
// gives a free index on the leftmost column (userId) — so the spec-suggested
// standalone `(userId)` index is deliberately omitted. Adding it would waste
// storage with zero query-plan gain.
//
// We DO add a standalone `(achievementId)` index because the composite PK
// can't serve non-leftmost lookups — same scalability gap I caught on
// user_progress.countryId in B-04. Enables "who unlocked X?" admin and
// "5 friends unlocked X" V2 social queries.
//
// FK delete behavior:
//   - userId       ON DELETE CASCADE  — Q-07 GDPR
//   - achievementId ON DELETE RESTRICT — catalog data; admin retiring an
//     achievement must first clear unlocks. Same logic as user_progress.countryId.
//
// `unlockedAt` is set on INSERT and never updated — unlocks are immutable
// events. No `$onUpdate` on this table.

import {
  pgTable,
  uuid,
  timestamp,
  index,
  primaryKey,
} from 'drizzle-orm/pg-core';
import { users } from './users.js';
import { achievements } from './achievements.js';

export const userAchievements = pgTable(
  'user_achievements',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    achievementId: uuid('achievement_id')
      .notNull()
      .references(() => achievements.id, { onDelete: 'restrict' }),
    unlockedAt: timestamp('unlocked_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.achievementId] }),
    index('user_achievements_achievement_idx').on(t.achievementId),
  ],
);

export type UserAchievement = typeof userAchievements.$inferSelect;
export type NewUserAchievement = typeof userAchievements.$inferInsert;
