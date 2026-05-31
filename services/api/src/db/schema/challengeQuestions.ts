// challenge_questions — per build-stages/B.md §B-06. Catalog table; arch doc
// doesn't spec this one, so B.md is sole source.
//
// Cross-doc reconciliation:
//   - `type` CHECK uses ALL_QUESTION_TYPES (5 values incl. map_tap) for
//     forward-compat with V2 seeds. App layer filters to V1_QUESTION_TYPES
//     when serving until W-05 lands.
//   - `explanation` and `isActive` are B-06 doc-patch additions.
//   - `slug` is added for B-09 seed idempotency. Spec doesn't mention it but
//     B-09 explicitly requires "natural unique col" for onConflictDoUpdate.
//     Per-country scope (UNIQUE (country_id, slug)) lets seeds use short
//     human-friendly slugs like `flag-1`, `capital-1`.
//
// Defense-in-depth CHECKs (Zod in B-08 is primary):
//   - type IN (...)             — discriminator
//   - difficulty BETWEEN 1 AND 3 — H-01 selection bucket
//   - correct_index >= 0 AND < jsonb_array_length(options)
//     (catches the real seed-typo case where the answer points past the list)
//   - jsonb_array_length(options) >= 2 — true_false has exactly 2; nothing
//     legitimate has fewer.

import { sql } from 'drizzle-orm';
import {
  pgTable,
  uuid,
  text,
  smallint,
  boolean,
  timestamp,
  jsonb,
  index,
  uniqueIndex,
  check,
} from 'drizzle-orm/pg-core';
import { ALL_QUESTION_TYPES } from '@wandolo/shared';
import type { QuestionType } from '@wandolo/shared';
import { countries } from './countries.js';

const questionTypeList = sql.raw(
  ALL_QUESTION_TYPES.map((t) => `'${t.replace(/'/g, "''")}'`).join(', '),
);

export const challengeQuestions = pgTable(
  'challenge_questions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    countryId: uuid('country_id')
      .notNull()
      .references(() => countries.id, { onDelete: 'restrict' }),

    slug: text('slug').notNull(),

    type: text('type').$type<QuestionType>().notNull(),
    // No default — content-critical. A silent default would absorb bad seed
    // data into the wrong H-01 difficulty bucket invisibly.
    difficulty: smallint('difficulty').notNull(),
    question: text('question').notNull(),
    imageUrl: text('image_url'),
    options: jsonb('options').$type<string[]>().notNull(),
    correctIndex: smallint('correct_index').notNull(),
    explanation: text('explanation'),
    isActive: boolean('is_active').notNull().default(true),

    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    // Per-country slug — required by B-09 onConflictDoUpdate.
    uniqueIndex('challenge_questions_country_slug_uniq').on(t.countryId, t.slug),

    // H-01 balanced selection: WHERE country_id=? AND is_active=true [AND
    // difficulty=?]. Partial index keeps it tight since most rows are active.
    index('challenge_questions_country_difficulty_active_idx')
      .on(t.countryId, t.difficulty)
      .where(sql`${t.isActive} = true`),

    check('challenge_questions_type_chk', sql`${t.type} IN (${questionTypeList})`),
    check(
      'challenge_questions_difficulty_chk',
      sql`${t.difficulty} BETWEEN 1 AND 3`,
    ),
    check(
      'challenge_questions_options_min_chk',
      sql`jsonb_array_length(${t.options}) >= 2`,
    ),
    check(
      'challenge_questions_correct_index_chk',
      sql`${t.correctIndex} >= 0 AND ${t.correctIndex} < jsonb_array_length(${t.options})`,
    ),
  ],
);

export type ChallengeQuestion = typeof challengeQuestions.$inferSelect;
export type NewChallengeQuestion = typeof challengeQuestions.$inferInsert;
