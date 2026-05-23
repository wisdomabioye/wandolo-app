// Integration tests for the `user_progress` schema. Exercises:
//   - defaults + round-trip
//   - FK behavior (user CASCADE, country RESTRICT)
//   - composite unique (userId, countryId)
//   - non-negative CHECKs
//   - $onUpdate timestamp

import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { eq, sql } from 'drizzle-orm';
import { users } from './users.js';
import { countries } from './countries.js';
import { userProgress, type NewUserProgress } from './userProgress.js';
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

describe.skipIf(!integrationTestsEnabled)('user_progress schema', () => {
  it('inserts minimal row and applies defaults', async () => {
    const u = await createUser();
    const c = await createCountry();

    const [row] = await db()
      .insert(userProgress)
      .values({ userId: u.id, countryId: c.id })
      .returning();

    expect(row).toBeDefined();
    expect(row!.completed).toBe(false);
    expect(row!.challengeAttempted).toBe(false);
    expect(row!.challengeAttempts).toBe(0);
    expect(row!.challengeBestScore).toBeNull();
    expect(row!.savedToJournal).toBe(false);
    expect(row!.journalNote).toBeNull();
    expect(row!.journalSavedAt).toBeNull();
    expect(row!.lastChallengeAt).toBeNull();
    expect(row!.firstExploredAt).toBeInstanceOf(Date);
    expect(row!.lastVisitedAt).toBeInstanceOf(Date);
    // firstExploredAt and lastVisitedAt both default to now() — within one
    // statement Postgres returns the same transaction-start time, so they
    // should be equal on initial insert.
    expect(row!.firstExploredAt.getTime()).toBe(row!.lastVisitedAt.getTime());
  });

  it('round-trips full payload', async () => {
    const u = await createUser();
    const c = await createCountry();
    const payload: NewUserProgress = {
      userId: u.id,
      countryId: c.id,
      completed: true,
      challengeAttempted: true,
      challengeBestScore: 95,
      challengeAttempts: 3,
      lastChallengeAt: new Date(),
      savedToJournal: true,
      journalNote: 'Wonderful place — must return.',
      journalSavedAt: new Date(),
    };
    const [inserted] = await db().insert(userProgress).values(payload).returning();
    expect(inserted!.completed).toBe(true);
    expect(inserted!.challengeBestScore).toBe(95);
    expect(inserted!.challengeAttempts).toBe(3);
    expect(inserted!.savedToJournal).toBe(true);
    expect(inserted!.journalNote).toBe('Wonderful place — must return.');
  });

  it('rejects duplicate (userId, countryId)', async () => {
    const u = await createUser();
    const c = await createCountry();
    await db().insert(userProgress).values({ userId: u.id, countryId: c.id });
    await expectConstraintViolation(
      db().insert(userProgress).values({ userId: u.id, countryId: c.id }),
      'user_progress_user_country_uniq',
    );
  });

  it('allows the same user across different countries', async () => {
    const u = await createUser();
    const c1 = await createCountry();
    const c2 = await createCountry();
    await db()
      .insert(userProgress)
      .values([
        { userId: u.id, countryId: c1.id },
        { userId: u.id, countryId: c2.id },
      ]);
    const rows = await db().select().from(userProgress).where(eq(userProgress.userId, u.id));
    expect(rows).toHaveLength(2);
  });

  it('rejects insert with unknown userId (FK violation)', async () => {
    const c = await createCountry();
    await expectConstraintViolation(
      db()
        .insert(userProgress)
        .values({ userId: '00000000-0000-0000-0000-000000000000', countryId: c.id }),
      'user_progress_user_id_users_id_fk',
    );
  });

  it('rejects insert with unknown countryId (FK violation)', async () => {
    const u = await createUser();
    await expectConstraintViolation(
      db()
        .insert(userProgress)
        .values({ userId: u.id, countryId: '00000000-0000-0000-0000-000000000000' }),
      'user_progress_country_id_countries_id_fk',
    );
  });

  it('cascades deletion of a user to user_progress', async () => {
    const u = await createUser();
    const c = await createCountry();
    await db().insert(userProgress).values({ userId: u.id, countryId: c.id });

    await db().delete(users).where(eq(users.id, u.id));

    const remaining = await db().select().from(userProgress).where(eq(userProgress.userId, u.id));
    expect(remaining).toHaveLength(0);
  });

  it('blocks deletion of a country with progress rows (RESTRICT)', async () => {
    const u = await createUser();
    const c = await createCountry();
    await db().insert(userProgress).values({ userId: u.id, countryId: c.id });

    await expectConstraintViolation(
      db().delete(countries).where(eq(countries.id, c.id)),
      'user_progress_country_id_countries_id_fk',
    );
  });

  it('rejects negative challenge_best_score (CHECK)', async () => {
    const u = await createUser();
    const c = await createCountry();
    await expectConstraintViolation(
      db()
        .insert(userProgress)
        .values({ userId: u.id, countryId: c.id, challengeBestScore: -1 }),
      'user_progress_best_score_nonneg_chk',
    );
  });

  it('rejects negative challenge_attempts (CHECK)', async () => {
    const u = await createUser();
    const c = await createCountry();
    await expectConstraintViolation(
      db()
        .insert(userProgress)
        .values({ userId: u.id, countryId: c.id, challengeAttempts: -1 }),
      'user_progress_attempts_nonneg_chk',
    );
  });

  it('allows challengeBestScore = 0 (boundary)', async () => {
    const u = await createUser();
    const c = await createCountry();
    const [row] = await db()
      .insert(userProgress)
      .values({ userId: u.id, countryId: c.id, challengeBestScore: 0 })
      .returning();
    expect(row!.challengeBestScore).toBe(0);
  });

  it('updates `updatedAt` on row update via $onUpdate', async () => {
    const u = await createUser();
    const c = await createCountry();
    const [inserted] = await db()
      .insert(userProgress)
      .values({ userId: u.id, countryId: c.id })
      .returning();

    await new Promise((r) => setTimeout(r, 10));

    const [updated] = await db()
      .update(userProgress)
      .set({ completed: true })
      .where(eq(userProgress.id, inserted!.id))
      .returning();

    expect(updated!.updatedAt.getTime()).toBeGreaterThan(inserted!.updatedAt.getTime());
    expect(updated!.firstExploredAt.getTime()).toBe(inserted!.firstExploredAt.getTime());
  });

  it('partial journal index: row is queryable when savedToJournal=true', async () => {
    const u = await createUser();
    const c = await createCountry();
    await db().insert(userProgress).values({
      userId: u.id,
      countryId: c.id,
      savedToJournal: true,
      journalNote: 'first',
    });

    // Force the planner to consider the partial index. We're not asserting
    // plan shape (brittle) — just that the predicate-matching query returns
    // the row. The partial index is a perf concern; correctness is what we
    // can sensibly test here.
    const rows = await db()
      .select()
      .from(userProgress)
      .where(sql`${userProgress.userId} = ${u.id} AND ${userProgress.savedToJournal} = true`);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.journalNote).toBe('first');
  });
});
