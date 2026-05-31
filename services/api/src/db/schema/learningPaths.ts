// learning_paths — per 03-ARCHITECTURE.md §3 + build-stages/B.md §B-07.
// Catalog table; ~10-20 rows V1, ~50 V2.
//
// `countryIds` holds an ordered jsonb<string[]> of country UUIDs. This is a
// deliberate choice over a junction table:
//   - ordered sequences are the natural shape of a learning path
//   - V1 query pattern is "render this path's countries in order", which is
//     just a single SELECT + the UUID list — no join needed
//   - the orphan-ID risk (a country deleted while still listed in a path)
//     is documented as OI-20 with the same accepted-tradeoff framing as
//     OI-18 (challenge_results.questionIdsSeen). Risk surface is small:
//     ~10-20 paths, countries are RESTRICTed when in user_progress.
//
// Index choice (deliberate deviation from spec): B.md asks for
// `learning_paths.isActive`, but the actual read pattern is
// `WHERE is_active = true ORDER BY sort_order`. A plain low-cardinality
// boolean index is barely useful (Postgres often skips it for seq scan).
// A partial `(sort_order) WHERE is_active = true` is tighter (smaller —
// only stores the ~99% active rows) and pre-sorted for the ORDER BY.
//
// Defense-in-depth CHECKs:
//   - difficulty IN ('beginner', 'intermediate', 'advanced')
//   - jsonb_array_length(country_ids) >= 1 (empty path is malformed)
//   - estimated_minutes IS NULL OR >= 0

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
import { LEARNING_PATH_DIFFICULTIES } from '@wandolo/shared';
import type { LearningPathDifficulty } from '@wandolo/shared';

const difficultyList = sql.raw(
  LEARNING_PATH_DIFFICULTIES.map((d) => `'${d.replace(/'/g, "''")}'`).join(', '),
);

export const learningPaths = pgTable(
  'learning_paths',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    slug: text('slug').notNull().unique(),
    title: text('title').notNull(),
    description: text('description').notNull(),
    coverImageUrl: text('cover_image_url'),

    countryIds: jsonb('country_ids').$type<string[]>().notNull(),

    estimatedMinutes: integer('estimated_minutes'),
    difficulty: text('difficulty')
      .$type<LearningPathDifficulty>()
      .notNull()
      .default('beginner'),
    isPremium: boolean('is_premium').notNull().default(false),
    isActive: boolean('is_active').notNull().default(true),
    sortOrder: integer('sort_order').notNull().default(0),

    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index('learning_paths_active_sort_idx')
      .on(t.sortOrder)
      .where(sql`${t.isActive} = true`),

    check(
      'learning_paths_difficulty_chk',
      sql`${t.difficulty} IN (${difficultyList})`,
    ),
    check(
      'learning_paths_country_ids_min_chk',
      sql`jsonb_array_length(${t.countryIds}) >= 1`,
    ),
    check(
      'learning_paths_estimated_minutes_nonneg_chk',
      sql`${t.estimatedMinutes} IS NULL OR ${t.estimatedMinutes} >= 0`,
    ),
  ],
);

export type LearningPath = typeof learningPaths.$inferSelect;
export type NewLearningPath = typeof learningPaths.$inferInsert;
