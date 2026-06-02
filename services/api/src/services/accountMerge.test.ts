// Integration test for the anonymous→account progress merge. Real DB.
// Gated on DATABASE_URL_TEST (self-migrates via initTestDb).

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { eq } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { recomputeXpTotal } from '@wandolo/shared';
import {
  closeTestDb,
  createAchievement,
  createChallengeResult,
  createCountry,
  createLearningPath,
  createUser,
  db as testDb,
  initTestDb,
  integrationTestsEnabled,
  truncateAll,
} from '../__tests__/db.js';
import { challengeResults } from '../db/schema/challengeResults.js';
import { leagueMemberships } from '../db/schema/leagueMemberships.js';
import { pathCompletions } from '../db/schema/pathCompletions.js';
import { userAchievements } from '../db/schema/userAchievements.js';
import { userProgress } from '../db/schema/userProgress.js';
import { userProgressVisits } from '../db/schema/userProgressVisits.js';
import { users } from '../db/schema/users.js';

let mergeAnonymousInto!: (typeof import('./accountMerge.js'))['mergeAnonymousInto'];

beforeAll(async () => {
  if (!integrationTestsEnabled) return;
  vi.stubEnv('DATABASE_URL', process.env.DATABASE_URL_TEST!);
  await initTestDb();
  ({ mergeAnonymousInto } = await import('./accountMerge.js'));
});

afterAll(async () => {
  if (!integrationTestsEnabled) return;
  await closeTestDb();
  vi.unstubAllEnvs();
});

beforeEach(async () => {
  if (!integrationTestsEnabled) return;
  await truncateAll();
});

let googleSeq = 0;
const googleUser = () => {
  googleSeq += 1;
  return createUser({
    authProvider: 'google',
    authProviderUid: `g-uid-${googleSeq}`,
    email: `g${googleSeq}@example.com`,
  });
};

describe.skipIf(!integrationTestsEnabled)('mergeAnonymousInto', () => {
  it('moves disjoint progress, soft-deletes the source, and recomputes XP deterministically', async () => {
    const source = await createUser(); // anonymous
    const target = await googleUser();
    const a = await createCountry({ name: 'A', continent: 'Africa' });
    const b = await createCountry({ name: 'B', continent: 'Asia' });
    const c = await createCountry({ name: 'C', continent: 'Europe' });

    await testDb()
      .insert(userProgress)
      .values([
        { userId: source.id, countryId: a.id, completed: true },
        { userId: source.id, countryId: b.id, completed: false },
      ]);
    await createChallengeResult(source.id, a.id, 5); // perfect
    await testDb()
      .insert(userProgress)
      .values({ userId: target.id, countryId: c.id, completed: false });

    const { merged, targetUser } = await mergeAnonymousInto({
      sourceId: source.id,
      targetId: target.id,
    });
    expect(merged).toBe(true);

    // All three countries now belong to the target; none to the source.
    const tgtProg = await testDb()
      .select()
      .from(userProgress)
      .where(eq(userProgress.userId, target.id));
    expect(tgtProg).toHaveLength(3);
    expect(
      await testDb().select().from(userProgress).where(eq(userProgress.userId, source.id)),
    ).toHaveLength(0);

    // Source soft-deleted; its challenge result reassigned to the target.
    const [srcRow] = await testDb().select().from(users).where(eq(users.id, source.id));
    expect(srcRow!.deletedAt).not.toBeNull();
    const tgtResults = await testDb()
      .select()
      .from(challengeResults)
      .where(eq(challengeResults.userId, target.id));
    expect(tgtResults).toHaveLength(1);

    // Deterministic XP = formula over the merged facts (no achievements seeded).
    const expectedXp = recomputeXpTotal({
      countriesExplored: 3,
      profilesCompleted: 1,
      journalSaves: 0,
      challengeScores: [5],
      pathCompletions: 0,
      achievementXp: 0,
    });
    expect(targetUser.xpTotal).toBe(expectedXp);
    expect(targetUser.countriesExploredCount).toBe(3);
    expect(targetUser.challengesCompletedCount).toBe(1);
    expect(targetUser.perfectScoresCount).toBe(1);
    expect(new Set(targetUser.continentsTouched)).toEqual(new Set(['Africa', 'Asia', 'Europe']));
  });

  it('reconciles a country explored by BOTH (one row, OR-ed completed, visits moved)', async () => {
    const source = await createUser();
    const target = await googleUser();
    const x = await createCountry({ name: 'X', continent: 'Africa' });

    const [tgtProg] = await testDb()
      .insert(userProgress)
      .values({ userId: target.id, countryId: x.id, completed: false })
      .returning();
    const [srcProg] = await testDb()
      .insert(userProgress)
      .values({ userId: source.id, countryId: x.id, completed: true })
      .returning();
    await testDb().insert(userProgressVisits).values({ userProgressId: srcProg!.id });

    const { targetUser } = await mergeAnonymousInto({ sourceId: source.id, targetId: target.id });

    // Exactly one row for X (the unique (user,country) constraint held), completed OR-ed true.
    const tgtProgRows = await testDb()
      .select()
      .from(userProgress)
      .where(eq(userProgress.userId, target.id));
    expect(tgtProgRows).toHaveLength(1);
    expect(tgtProgRows[0]!.completed).toBe(true);
    // The source's visit was re-pointed to the target's surviving progress row.
    const visits = await testDb()
      .select()
      .from(userProgressVisits)
      .where(eq(userProgressVisits.userProgressId, tgtProg!.id));
    expect(visits.length).toBeGreaterThanOrEqual(1);
    expect(targetUser.countriesExploredCount).toBe(1); // counted once, not twice
  });

  it('is an idempotent no-op when the source was already merged', async () => {
    const source = await createUser();
    const target = await googleUser();
    const a = await createCountry({ name: 'A', continent: 'Africa' });
    await testDb().insert(userProgress).values({ userId: source.id, countryId: a.id });

    const first = await mergeAnonymousInto({ sourceId: source.id, targetId: target.id });
    expect(first.merged).toBe(true);

    const second = await mergeAnonymousInto({ sourceId: source.id, targetId: target.id });
    expect(second.merged).toBe(false);
    expect(second.targetUser.xpTotal).toBe(first.targetUser.xpTotal);
    expect(second.targetUser.countriesExploredCount).toBe(1);
  });

  it('frees the anonymous device id so the device can start a fresh session', async () => {
    const deviceId = 'device-to-reuse';
    const source = await createUser({ authProviderUid: deviceId }); // anonymous
    const target = await googleUser();

    await mergeAnonymousInto({ sourceId: source.id, targetId: target.id });

    // The soft-deleted source no longer holds the device id (tombstoned).
    const [src] = await testDb().select().from(users).where(eq(users.id, source.id));
    expect(src!.deletedAt).not.toBeNull();
    expect(src!.authProviderUid).not.toBe(deviceId);
    // A fresh anonymous user can now claim that device id (no unique collision).
    const fresh = await createUser({ authProviderUid: deviceId });
    expect(fresh.authProviderUid).toBe(deviceId);
  });

  it('rejects a non-anonymous source', async () => {
    const source = await googleUser(); // not anonymous
    const target = await googleUser();
    await expect(
      mergeAnonymousInto({ sourceId: source.id, targetId: target.id }),
    ).rejects.toThrow(/anonymous/i);
  });

  it('rejects merging an account into itself', async () => {
    const u = await createUser();
    await expect(mergeAnonymousInto({ sourceId: u.id, targetId: u.id })).rejects.toThrow(/itself/i);
  });

  it('dedupes data BOTH accounts share (achievements, paths, league weeks) — no PK violation, counted once', async () => {
    const source = await createUser();
    const target = await googleUser();
    const a = await createCountry({ name: 'A', continent: 'Africa' });
    // Both explored + completed A (conflict reconcile path).
    await testDb()
      .insert(userProgress)
      .values([
        { userId: source.id, countryId: a.id, completed: true },
        { userId: target.id, countryId: a.id, completed: true },
      ]);
    // A shared achievement — threshold high so the merge's re-eval won't unlock
    // it from merged stats; both already hold it (exercises the drop-dup branch).
    const ach = await createAchievement({
      slug: 'shared',
      criteria: { type: 'countries_explored', threshold: 99 },
      xpReward: 25,
    });
    await testDb()
      .insert(userAchievements)
      .values([
        { userId: source.id, achievementId: ach.id },
        { userId: target.id, achievementId: ach.id },
      ]);
    // A shared completed path.
    const path = await createLearningPath([a.id], { slug: 'shared-path' });
    await testDb()
      .insert(pathCompletions)
      .values([
        { userId: source.id, pathId: path.id },
        { userId: target.id, pathId: path.id },
      ]);
    // A shared league week — weeklyXp must SUM.
    const cohort = randomUUID();
    await testDb()
      .insert(leagueMemberships)
      .values([
        { userId: source.id, weekId: '2026-W22', division: 'bronze', cohortId: cohort, weeklyXp: 30 },
        { userId: target.id, weekId: '2026-W22', division: 'bronze', cohortId: cohort, weeklyXp: 20 },
      ]);

    const { targetUser } = await mergeAnonymousInto({ sourceId: source.id, targetId: target.id });

    // Exactly one surviving row each under the target; none under the source.
    const ua = await testDb()
      .select()
      .from(userAchievements)
      .where(eq(userAchievements.userId, target.id));
    expect(ua).toHaveLength(1);
    expect(
      await testDb().select().from(userAchievements).where(eq(userAchievements.userId, source.id)),
    ).toHaveLength(0);
    expect(
      await testDb().select().from(pathCompletions).where(eq(pathCompletions.userId, target.id)),
    ).toHaveLength(1);
    expect(
      await testDb().select().from(userProgress).where(eq(userProgress.userId, target.id)),
    ).toHaveLength(1);
    // Shared league week summed (30 + 20).
    const lm = await testDb()
      .select()
      .from(leagueMemberships)
      .where(eq(leagueMemberships.userId, target.id));
    expect(lm).toHaveLength(1);
    expect(lm[0]!.weeklyXp).toBe(50);

    // XP counts the shared achievement + path once each.
    const expectedXp = recomputeXpTotal({
      countriesExplored: 1,
      profilesCompleted: 1,
      journalSaves: 0,
      challengeScores: [],
      pathCompletions: 1,
      achievementXp: 25,
    });
    expect(targetUser.xpTotal).toBe(expectedXp);
  });

  it('unlocks achievements the COMBINED stats now qualify for, and counts their XP once', async () => {
    const ach = await createAchievement({
      slug: 'explore-3',
      criteria: { type: 'countries_explored', threshold: 3 },
      xpReward: 50,
    });
    const source = await createUser();
    const target = await googleUser();
    const a = await createCountry({ name: 'A', continent: 'Africa' });
    const b = await createCountry({ name: 'B', continent: 'Asia' });
    const c = await createCountry({ name: 'C', continent: 'Europe' });
    await testDb()
      .insert(userProgress)
      .values([
        { userId: source.id, countryId: a.id },
        { userId: source.id, countryId: b.id },
      ]);
    await testDb().insert(userProgress).values({ userId: target.id, countryId: c.id });

    const { targetUser } = await mergeAnonymousInto({ sourceId: source.id, targetId: target.id });

    const unlocked = await testDb()
      .select()
      .from(userAchievements)
      .where(eq(userAchievements.userId, target.id));
    expect(unlocked.map((r) => r.achievementId)).toContain(ach.id);

    const expectedXp = recomputeXpTotal({
      countriesExplored: 3,
      profilesCompleted: 0,
      journalSaves: 0,
      challengeScores: [],
      pathCompletions: 0,
      achievementXp: 50,
    });
    expect(targetUser.xpTotal).toBe(expectedXp);
  });
});
