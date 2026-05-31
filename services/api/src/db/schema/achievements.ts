// achievements — per 03-ARCHITECTURE.md §3 Achievements and build-stages/B.md
// §B-05. Catalog table seeded at deploy time (E-05); ~10 rows in V1.
//
// Cross-doc reconciliation:
//   - category: B.md = 5 (+ social), arch doc = 4. B.md wins (V2 social
//     achievements live in 06-FEATURES-V2.md).
//   - tier: B.md = 5 (+ diamond), arch doc = 4. B.md wins.
//   - criteria.type: B.md = 7 (incl. continents_touched), arch doc swaps
//     continents_touched for xp_total. B.md wins because A10 uses
//     continents_touched in V1; xp_total isn't used by any V1/V2 achievement.
//
// `criteria` is a snapshot at write time, by design:
//   - User unlocks are immutable events stored in user_achievements.
//   - Changing `criteria.threshold` upward just makes the achievement harder
//     to unlock going forward; already-unlocked rows stay valid.
//   - Lowering a threshold would create implied retroactive unlocks; that's
//     an admin discipline concern, not a schema bug.
//
// Defense in depth at the DB layer (Zod in B-08 is primary):
//   - CHECK on `category`, `tier`, `xp_reward` (matching the countries.continent
//     pattern from B-03).
//   - CHECK on `criteria->>'type'` — discriminator only; the rest of the
//     criteria shape (threshold, continent, customCheck) is Zod-only because
//     conditional CHECKs on jsonb get unreadable fast.

import { sql } from 'drizzle-orm';
import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  index,
  check,
} from 'drizzle-orm/pg-core';
import {
  ACHIEVEMENT_CATEGORIES,
  ACHIEVEMENT_CRITERIA_TYPES,
  ACHIEVEMENT_TIERS,
} from '@wandolo/shared';
import type {
  AchievementCategory,
  AchievementCriteria,
  AchievementTier,
} from '@wandolo/shared';

// SQL `IN (...)` fragments built from the canonical const tuples so a change
// in @wandolo/shared shows up in the next `db:generate` diff.
const categoryList = sql.raw(
  ACHIEVEMENT_CATEGORIES.map((c) => `'${c.replace(/'/g, "''")}'`).join(', '),
);
const tierList = sql.raw(
  ACHIEVEMENT_TIERS.map((t) => `'${t.replace(/'/g, "''")}'`).join(', '),
);
const criteriaTypeList = sql.raw(
  ACHIEVEMENT_CRITERIA_TYPES.map((t) => `'${t.replace(/'/g, "''")}'`).join(', '),
);

export const achievements = pgTable(
  'achievements',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    slug: text('slug').notNull().unique(),
    title: text('title').notNull(),
    description: text('description').notNull(),
    iconUrl: text('icon_url'),
    xpReward: integer('xp_reward').notNull().default(25),

    criteria: jsonb('criteria').$type<AchievementCriteria>().notNull(),

    category: text('category').$type<AchievementCategory>().notNull(),
    tier: text('tier').$type<AchievementTier>().notNull().default('bronze'),
    isSecret: boolean('is_secret').notNull().default(false),
    sortOrder: integer('sort_order').notNull().default(0),

    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index('achievements_category_idx').on(t.category),

    check('achievements_category_chk', sql`${t.category} IN (${categoryList})`),
    check('achievements_tier_chk', sql`${t.tier} IN (${tierList})`),
    check(
      'achievements_criteria_type_chk',
      sql`${t.criteria}->>'type' IN (${criteriaTypeList})`,
    ),
    check('achievements_xp_reward_nonneg_chk', sql`${t.xpReward} >= 0`),
  ],
);

export type Achievement = typeof achievements.$inferSelect;
export type NewAchievement = typeof achievements.$inferInsert;
