// Integration tests for `challenge_questions`. Exercises every CHECK,
// FK behavior, unique (countryId, slug), and the acceptance criterion from
// B.md §B-06: "MC with 4 options inserts".

import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { countries } from './countries.js';
import { challengeQuestions, type NewChallengeQuestion } from './challengeQuestions.js';
import {
  closeTestDb,
  createCountry,
  db,
  expectConstraintViolation,
  initTestDb,
  integrationTestsEnabled,
  truncateAll,
} from '../../__tests__/db.js';

beforeAll(initTestDb);
afterAll(closeTestDb);
beforeEach(truncateAll);

describe.skipIf(!integrationTestsEnabled)('challenge_questions schema', () => {
  it('inserts a 4-option multiple_choice and applies defaults', async () => {
    const c = await createCountry();
    const [row] = await db()
      .insert(challengeQuestions)
      .values({
        countryId: c.id,
        slug: 'flag-1',
        type: 'multiple_choice',
        difficulty: 2,
        question: 'What is the flag of this country?',
        options: ['A', 'B', 'C', 'D'],
        correctIndex: 0,
      })
      .returning();
    expect(row!.isActive).toBe(true);
    expect(row!.explanation).toBeNull();
    expect(row!.imageUrl).toBeNull();
    expect(row!.createdAt).toBeInstanceOf(Date);
  });

  it('accepts all V1 question types', async () => {
    const c = await createCountry();
    const rows: NewChallengeQuestion[] = [
      {
        countryId: c.id,
        slug: 'mc',
        type: 'multiple_choice',
        difficulty: 1,
        question: 'q',
        options: ['A', 'B', 'C', 'D'],
        correctIndex: 1,
      },
      {
        countryId: c.id,
        slug: 'tf',
        type: 'true_false',
        difficulty: 1,
        question: 'q',
        options: ['True', 'False'],
        correctIndex: 0,
      },
      {
        countryId: c.id,
        slug: 'img',
        type: 'image_identify',
        difficulty: 2,
        question: 'q',
        options: ['A', 'B', 'C'],
        correctIndex: 2,
      },
      {
        countryId: c.id,
        slug: 'flag',
        type: 'flag_match',
        difficulty: 3,
        question: 'q',
        options: ['A', 'B'],
        correctIndex: 1,
      },
    ];
    await db().insert(challengeQuestions).values(rows);
    const all = await db().select().from(challengeQuestions);
    expect(all).toHaveLength(4);
  });

  it('accepts map_tap type (V2 forward-compat)', async () => {
    const c = await createCountry();
    const [row] = await db()
      .insert(challengeQuestions)
      .values({
        countryId: c.id,
        slug: 'map-1',
        type: 'map_tap',
        difficulty: 2,
        question: 'q',
        options: ['A', 'B'],
        correctIndex: 0,
      })
      .returning();
    expect(row!.type).toBe('map_tap');
  });

  it('rejects unknown type (CHECK violation)', async () => {
    const c = await createCountry();
    await expectConstraintViolation(
      db().insert(challengeQuestions).values({
        countryId: c.id,
        slug: 'bad',
        type: 'not_a_type' as never,
        difficulty: 1,
        question: 'q',
        options: ['A', 'B'],
        correctIndex: 0,
      }),
      'challenge_questions_type_chk',
    );
  });

  it('rejects difficulty 0 and 4 (CHECK 1-3)', async () => {
    const c = await createCountry();
    await expectConstraintViolation(
      db().insert(challengeQuestions).values({
        countryId: c.id,
        slug: 'd0',
        type: 'multiple_choice',
        difficulty: 0,
        question: 'q',
        options: ['A', 'B'],
        correctIndex: 0,
      }),
      'challenge_questions_difficulty_chk',
    );
    await expectConstraintViolation(
      db().insert(challengeQuestions).values({
        countryId: c.id,
        slug: 'd4',
        type: 'multiple_choice',
        difficulty: 4,
        question: 'q',
        options: ['A', 'B'],
        correctIndex: 0,
      }),
      'challenge_questions_difficulty_chk',
    );
  });

  it('rejects options with fewer than 2 entries', async () => {
    const c = await createCountry();
    await expectConstraintViolation(
      db().insert(challengeQuestions).values({
        countryId: c.id,
        slug: 'one-opt',
        type: 'multiple_choice',
        difficulty: 1,
        question: 'q',
        options: ['only'],
        correctIndex: 0,
      }),
      'challenge_questions_options_min_chk',
    );
  });

  it('rejects negative correctIndex', async () => {
    const c = await createCountry();
    await expectConstraintViolation(
      db().insert(challengeQuestions).values({
        countryId: c.id,
        slug: 'neg-ci',
        type: 'multiple_choice',
        difficulty: 1,
        question: 'q',
        options: ['A', 'B'],
        correctIndex: -1,
      }),
      'challenge_questions_correct_index_chk',
    );
  });

  it('rejects correctIndex past end of options', async () => {
    const c = await createCountry();
    await expectConstraintViolation(
      db().insert(challengeQuestions).values({
        countryId: c.id,
        slug: 'past-end',
        type: 'multiple_choice',
        difficulty: 1,
        question: 'q',
        options: ['A', 'B'],
        correctIndex: 2,
      }),
      'challenge_questions_correct_index_chk',
    );
  });

  it('rejects duplicate (countryId, slug)', async () => {
    const c = await createCountry();
    await db().insert(challengeQuestions).values({
      countryId: c.id,
      slug: 'dup',
      type: 'multiple_choice',
      difficulty: 1,
      question: 'q',
      options: ['A', 'B'],
      correctIndex: 0,
    });
    await expectConstraintViolation(
      db().insert(challengeQuestions).values({
        countryId: c.id,
        slug: 'dup',
        type: 'true_false',
        difficulty: 1,
        question: 'q',
        options: ['True', 'False'],
        correctIndex: 0,
      }),
      'challenge_questions_country_slug_uniq',
    );
  });

  it('allows same slug across different countries', async () => {
    const c1 = await createCountry();
    const c2 = await createCountry();
    await db()
      .insert(challengeQuestions)
      .values([
        {
          countryId: c1.id,
          slug: 'flag-1',
          type: 'multiple_choice',
          difficulty: 1,
          question: 'q',
          options: ['A', 'B'],
          correctIndex: 0,
        },
        {
          countryId: c2.id,
          slug: 'flag-1',
          type: 'multiple_choice',
          difficulty: 1,
          question: 'q',
          options: ['A', 'B'],
          correctIndex: 0,
        },
      ]);
    const all = await db().select().from(challengeQuestions);
    expect(all).toHaveLength(2);
  });

  it('rejects insert with unknown countryId (FK violation)', async () => {
    await expectConstraintViolation(
      db().insert(challengeQuestions).values({
        countryId: '00000000-0000-0000-0000-000000000000',
        slug: 'orphan',
        type: 'multiple_choice',
        difficulty: 1,
        question: 'q',
        options: ['A', 'B'],
        correctIndex: 0,
      }),
      'challenge_questions_country_id_countries_id_fk',
    );
  });

  it('blocks country deletion when questions exist (RESTRICT)', async () => {
    const c = await createCountry();
    await db().insert(challengeQuestions).values({
      countryId: c.id,
      slug: 'q1',
      type: 'multiple_choice',
      difficulty: 1,
      question: 'q',
      options: ['A', 'B'],
      correctIndex: 0,
    });
    await expectConstraintViolation(
      db().delete(countries).where(eq(countries.id, c.id)),
      'challenge_questions_country_id_countries_id_fk',
    );
  });
});
