// Integration tests for the `user_progress_visits` schema. Exercises:
//   - defaults + round-trip
//   - cascade from user_progress (and 2-hop cascade from user)
//   - multi-visit per user_progress, ordering
//   - FK violation on unknown parent

import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { desc, eq } from 'drizzle-orm';
import { users } from './users.js';
import { userProgress } from './userProgress.js';
import { userProgressVisits } from './userProgressVisits.js';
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

async function createProgress() {
  const u = await createUser();
  const c = await createCountry();
  const [p] = await db()
    .insert(userProgress)
    .values({ userId: u.id, countryId: c.id })
    .returning();
  return { user: u, country: c, progress: p! };
}

describe.skipIf(!integrationTestsEnabled)('user_progress_visits schema', () => {
  it('inserts a visit with default visitedAt = now()', async () => {
    const { progress } = await createProgress();
    const [v] = await db()
      .insert(userProgressVisits)
      .values({ userProgressId: progress.id })
      .returning();
    expect(v!.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(v!.userProgressId).toBe(progress.id);
    expect(v!.visitedAt).toBeInstanceOf(Date);
  });

  it('accepts multiple visits per user_progress with distinct timestamps', async () => {
    const { progress } = await createProgress();
    const t1 = new Date('2026-01-01T00:00:00Z');
    const t2 = new Date('2026-02-01T00:00:00Z');
    const t3 = new Date('2026-03-01T00:00:00Z');
    await db()
      .insert(userProgressVisits)
      .values([
        { userProgressId: progress.id, visitedAt: t1 },
        { userProgressId: progress.id, visitedAt: t2 },
        { userProgressId: progress.id, visitedAt: t3 },
      ]);

    const rows = await db()
      .select()
      .from(userProgressVisits)
      .where(eq(userProgressVisits.userProgressId, progress.id))
      .orderBy(desc(userProgressVisits.visitedAt));

    expect(rows).toHaveLength(3);
    expect(rows.map((r) => r.visitedAt.toISOString())).toEqual([
      t3.toISOString(),
      t2.toISOString(),
      t1.toISOString(),
    ]);
  });

  it('rejects insert with unknown userProgressId (FK violation)', async () => {
    await expectConstraintViolation(
      db()
        .insert(userProgressVisits)
        .values({ userProgressId: '00000000-0000-0000-0000-000000000000' }),
      'user_progress_visits_user_progress_id_user_progress_id_fk',
    );
  });

  it('cascades deletion of user_progress to visits', async () => {
    const { progress } = await createProgress();
    await db()
      .insert(userProgressVisits)
      .values([{ userProgressId: progress.id }, { userProgressId: progress.id }]);

    await db().delete(userProgress).where(eq(userProgress.id, progress.id));

    const remaining = await db()
      .select()
      .from(userProgressVisits)
      .where(eq(userProgressVisits.userProgressId, progress.id));
    expect(remaining).toHaveLength(0);
  });

  it('cascades 2-hop: deleting a user wipes their visits via user_progress', async () => {
    const { user, progress } = await createProgress();
    await db().insert(userProgressVisits).values({ userProgressId: progress.id });

    await db().delete(users).where(eq(users.id, user.id));

    // No way to filter by user directly — but if any visits row exists at
    // all, the cascade chain failed.
    const allVisits = await db().select().from(userProgressVisits);
    expect(allVisits).toHaveLength(0);
  });
});
