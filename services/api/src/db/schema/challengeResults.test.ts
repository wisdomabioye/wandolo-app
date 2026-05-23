// Integration tests for `challenge_results`. Exercises every CHECK,
// FK behavior (user CASCADE, country RESTRICT), defaults, and multi-attempt
// behavior (no composite unique).

import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { users } from './users.js';
import { countries } from './countries.js';
import { challengeResults } from './challengeResults.js';
import {
  closeTestDb,
  createCountry,
  createUser,
  db,
  expectConstraintViolation,
  initTestDb,
  integrationTestsEnabled,
  truncateAll,
} from '../../__tests__/db.js';

beforeAll(initTestDb);
afterAll(closeTestDb);
beforeEach(truncateAll);

describe.skipIf(!integrationTestsEnabled)('challenge_results schema', () => {
  it('inserts a row and applies completedAt default', async () => {
    const u = await createUser();
    const c = await createCountry();
    const [row] = await db()
      .insert(challengeResults)
      .values({
        userId: u.id,
        countryId: c.id,
        score: 4,
        totalQuestions: 5,
        timeSeconds: 120,
        xpEarned: 80,
        questionIdsSeen: ['q1', 'q2', 'q3', 'q4', 'q5'],
      })
      .returning();
    expect(row!.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(row!.completedAt).toBeInstanceOf(Date);
  });

  it('allows multiple attempts per (user, country) — no composite unique', async () => {
    const u = await createUser();
    const c = await createCountry();
    await db()
      .insert(challengeResults)
      .values([
        {
          userId: u.id,
          countryId: c.id,
          score: 3,
          totalQuestions: 5,
          timeSeconds: 100,
          xpEarned: 60,
          questionIdsSeen: ['a', 'b', 'c', 'd', 'e'],
        },
        {
          userId: u.id,
          countryId: c.id,
          score: 5,
          totalQuestions: 5,
          timeSeconds: 90,
          xpEarned: 100,
          questionIdsSeen: ['f', 'g', 'h', 'i', 'j'],
        },
      ]);
    const all = await db().select().from(challengeResults).where(eq(challengeResults.userId, u.id));
    expect(all).toHaveLength(2);
  });

  it('rejects negative score', async () => {
    const u = await createUser();
    const c = await createCountry();
    await expectConstraintViolation(
      db().insert(challengeResults).values({
        userId: u.id,
        countryId: c.id,
        score: -1,
        totalQuestions: 5,
        timeSeconds: 100,
        xpEarned: 0,
        questionIdsSeen: ['a', 'b', 'c', 'd', 'e'],
      }),
      'challenge_results_score_nonneg_chk',
    );
  });

  it('rejects total_questions = 0', async () => {
    const u = await createUser();
    const c = await createCountry();
    await expectConstraintViolation(
      db().insert(challengeResults).values({
        userId: u.id,
        countryId: c.id,
        score: 0,
        totalQuestions: 0,
        timeSeconds: 100,
        xpEarned: 0,
        questionIdsSeen: [],
      }),
      'challenge_results_total_questions_pos_chk',
    );
  });

  it('rejects score > total_questions', async () => {
    const u = await createUser();
    const c = await createCountry();
    await expectConstraintViolation(
      db().insert(challengeResults).values({
        userId: u.id,
        countryId: c.id,
        score: 6,
        totalQuestions: 5,
        timeSeconds: 100,
        xpEarned: 0,
        questionIdsSeen: ['a', 'b', 'c', 'd', 'e'],
      }),
      'challenge_results_score_le_total_chk',
    );
  });

  it('rejects negative time_seconds', async () => {
    const u = await createUser();
    const c = await createCountry();
    await expectConstraintViolation(
      db().insert(challengeResults).values({
        userId: u.id,
        countryId: c.id,
        score: 3,
        totalQuestions: 5,
        timeSeconds: -1,
        xpEarned: 0,
        questionIdsSeen: ['a', 'b', 'c', 'd', 'e'],
      }),
      'challenge_results_time_nonneg_chk',
    );
  });

  it('rejects negative xp_earned', async () => {
    const u = await createUser();
    const c = await createCountry();
    await expectConstraintViolation(
      db().insert(challengeResults).values({
        userId: u.id,
        countryId: c.id,
        score: 3,
        totalQuestions: 5,
        timeSeconds: 100,
        xpEarned: -1,
        questionIdsSeen: ['a', 'b', 'c', 'd', 'e'],
      }),
      'challenge_results_xp_nonneg_chk',
    );
  });

  it('rejects questionIdsSeen length ≠ total_questions', async () => {
    const u = await createUser();
    const c = await createCountry();
    await expectConstraintViolation(
      db().insert(challengeResults).values({
        userId: u.id,
        countryId: c.id,
        score: 3,
        totalQuestions: 5,
        timeSeconds: 100,
        xpEarned: 60,
        questionIdsSeen: ['a', 'b', 'c'], // 3 instead of 5
      }),
      'challenge_results_question_ids_count_chk',
    );
  });

  it('rejects insert with unknown userId (FK)', async () => {
    const c = await createCountry();
    await expectConstraintViolation(
      db().insert(challengeResults).values({
        userId: '00000000-0000-0000-0000-000000000000',
        countryId: c.id,
        score: 3,
        totalQuestions: 5,
        timeSeconds: 100,
        xpEarned: 60,
        questionIdsSeen: ['a', 'b', 'c', 'd', 'e'],
      }),
      'challenge_results_user_id_users_id_fk',
    );
  });

  it('rejects insert with unknown countryId (FK)', async () => {
    const u = await createUser();
    await expectConstraintViolation(
      db().insert(challengeResults).values({
        userId: u.id,
        countryId: '00000000-0000-0000-0000-000000000000',
        score: 3,
        totalQuestions: 5,
        timeSeconds: 100,
        xpEarned: 60,
        questionIdsSeen: ['a', 'b', 'c', 'd', 'e'],
      }),
      'challenge_results_country_id_countries_id_fk',
    );
  });

  it('cascades user deletion to challenge_results', async () => {
    const u = await createUser();
    const c = await createCountry();
    await db().insert(challengeResults).values({
      userId: u.id,
      countryId: c.id,
      score: 3,
      totalQuestions: 5,
      timeSeconds: 100,
      xpEarned: 60,
      questionIdsSeen: ['a', 'b', 'c', 'd', 'e'],
    });

    await db().delete(users).where(eq(users.id, u.id));

    const remaining = await db().select().from(challengeResults).where(eq(challengeResults.userId, u.id));
    expect(remaining).toHaveLength(0);
  });

  it('blocks country deletion when results exist (RESTRICT)', async () => {
    const u = await createUser();
    const c = await createCountry();
    await db().insert(challengeResults).values({
      userId: u.id,
      countryId: c.id,
      score: 3,
      totalQuestions: 5,
      timeSeconds: 100,
      xpEarned: 60,
      questionIdsSeen: ['a', 'b', 'c', 'd', 'e'],
    });
    await expectConstraintViolation(
      db().delete(countries).where(eq(countries.id, c.id)),
      'challenge_results_country_id_countries_id_fk',
    );
  });

  it('allows score = total_questions (boundary, perfect score)', async () => {
    const u = await createUser();
    const c = await createCountry();
    const [row] = await db()
      .insert(challengeResults)
      .values({
        userId: u.id,
        countryId: c.id,
        score: 5,
        totalQuestions: 5,
        timeSeconds: 60,
        xpEarned: 100,
        questionIdsSeen: ['a', 'b', 'c', 'd', 'e'],
      })
      .returning();
    expect(row!.score).toBe(5);
  });
});
