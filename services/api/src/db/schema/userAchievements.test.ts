// Integration tests for `user_achievements`. Exercises composite PK,
// FK behavior (CASCADE on user, RESTRICT on achievement), defaults.

import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { users } from './users.js';
import { achievements } from './achievements.js';
import { userAchievements } from './userAchievements.js';
import {
  closeTestDb,
  createAchievement,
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

describe.skipIf(!integrationTestsEnabled)('user_achievements schema', () => {
  it('inserts a row and applies unlockedAt default', async () => {
    const u = await createUser();
    const a = await createAchievement();
    const [row] = await db()
      .insert(userAchievements)
      .values({ userId: u.id, achievementId: a.id })
      .returning();

    expect(row!.userId).toBe(u.id);
    expect(row!.achievementId).toBe(a.id);
    expect(row!.unlockedAt).toBeInstanceOf(Date);
  });

  it('accepts (u1, a1), (u1, a2), (u2, a1) — composite PK allows different pairs', async () => {
    const u1 = await createUser();
    const u2 = await createUser();
    const a1 = await createAchievement();
    const a2 = await createAchievement();
    await db()
      .insert(userAchievements)
      .values([
        { userId: u1.id, achievementId: a1.id },
        { userId: u1.id, achievementId: a2.id },
        { userId: u2.id, achievementId: a1.id },
      ]);
    const all = await db().select().from(userAchievements);
    expect(all).toHaveLength(3);
  });

  it('rejects duplicate (userId, achievementId) — composite PK violation', async () => {
    const u = await createUser();
    const a = await createAchievement();
    await db().insert(userAchievements).values({ userId: u.id, achievementId: a.id });
    await expectConstraintViolation(
      db().insert(userAchievements).values({ userId: u.id, achievementId: a.id }),
      'user_achievements_user_id_achievement_id_pk',
    );
  });

  it('rejects insert with unknown userId (FK violation)', async () => {
    const a = await createAchievement();
    await expectConstraintViolation(
      db()
        .insert(userAchievements)
        .values({
          userId: '00000000-0000-0000-0000-000000000000',
          achievementId: a.id,
        }),
      'user_achievements_user_id_users_id_fk',
    );
  });

  it('rejects insert with unknown achievementId (FK violation)', async () => {
    const u = await createUser();
    await expectConstraintViolation(
      db()
        .insert(userAchievements)
        .values({
          userId: u.id,
          achievementId: '00000000-0000-0000-0000-000000000000',
        }),
      'user_achievements_achievement_id_achievements_id_fk',
    );
  });

  it('cascades user deletion to user_achievements', async () => {
    const u = await createUser();
    const a1 = await createAchievement();
    const a2 = await createAchievement();
    await db()
      .insert(userAchievements)
      .values([
        { userId: u.id, achievementId: a1.id },
        { userId: u.id, achievementId: a2.id },
      ]);

    await db().delete(users).where(eq(users.id, u.id));

    const remaining = await db()
      .select()
      .from(userAchievements)
      .where(eq(userAchievements.userId, u.id));
    expect(remaining).toHaveLength(0);
  });

  it('blocks achievement deletion with unlocks (RESTRICT)', async () => {
    const u = await createUser();
    const a = await createAchievement();
    await db().insert(userAchievements).values({ userId: u.id, achievementId: a.id });

    await expectConstraintViolation(
      db().delete(achievements).where(eq(achievements.id, a.id)),
      'user_achievements_achievement_id_achievements_id_fk',
    );
  });
});
