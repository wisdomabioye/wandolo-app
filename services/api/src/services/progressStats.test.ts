// Unit tests for `buildProgressStats`. Uses the integration DB so we exercise
// the real SQL aggregates (group-by, AVG, SUM with coalesce/nullif).

import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { vi } from 'vitest';
import {
  closeTestDb,
  createCountry,
  createUser,
  db as testDb,
  initTestDb,
  integrationTestsEnabled,
  truncateAll,
} from '../__tests__/db.js';
import { challengeResults } from '../db/schema/challengeResults.js';
import { userProgress } from '../db/schema/userProgress.js';
import { users } from '../db/schema/users.js';
import { eq } from 'drizzle-orm';

beforeAll(async () => {
  if (!integrationTestsEnabled) return;
  vi.stubEnv('DATABASE_URL', process.env.DATABASE_URL_TEST!);
  await initTestDb();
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

describe.skipIf(!integrationTestsEnabled)('buildProgressStats', () => {
  it('returns null for a missing user', async () => {
    const { buildProgressStats } = await import('./progressStats.js');
    const result = await buildProgressStats('00000000-0000-4000-8000-000000000000');
    expect(result).toBeNull();
  });

  it('returns null for a soft-deleted user', async () => {
    const { buildProgressStats } = await import('./progressStats.js');
    const u = await createUser();
    await testDb()
      .update(users)
      .set({ deletedAt: new Date() })
      .where(eq(users.id, u.id));
    const result = await buildProgressStats(u.id);
    expect(result).toBeNull();
  });

  it('zero state: fresh user, no progress, no challenges', async () => {
    const { buildProgressStats } = await import('./progressStats.js');
    const u = await createUser();
    const stats = await buildProgressStats(u.id);
    expect(stats).not.toBeNull();
    expect(stats!.xpTotal).toBe(0);
    expect(stats!.level).toBe(1);
    expect(stats!.xpToNextLevel).toBeGreaterThan(0);
    expect(stats!.streakDays).toBe(0);
    expect(stats!.countriesExplored).toBe(0);
    expect(stats!.countriesByContinent.Africa).toBe(0);
    expect(stats!.countriesByContinent.Asia).toBe(0);
    expect(stats!.challengesCompleted).toBe(0);
    expect(stats!.perfectScoresCount).toBe(0);
    expect(stats!.averageChallengeScore).toBe(0);
    expect(stats!.totalTimeExploringMinutes).toBe(0);
  });

  it('aggregates user_progress per continent', async () => {
    const { buildProgressStats } = await import('./progressStats.js');
    const u = await createUser();
    const africa1 = await createCountry({ name: 'Egypt', continent: 'Africa' });
    const africa2 = await createCountry({ name: 'Kenya', continent: 'Africa' });
    const asia = await createCountry({ name: 'Japan', continent: 'Asia' });
    await testDb().insert(userProgress).values([
      { userId: u.id, countryId: africa1.id },
      { userId: u.id, countryId: africa2.id },
      { userId: u.id, countryId: asia.id },
    ]);
    const stats = await buildProgressStats(u.id);
    expect(stats!.countriesExplored).toBe(3);
    expect(stats!.countriesByContinent.Africa).toBe(2);
    expect(stats!.countriesByContinent.Asia).toBe(1);
    expect(stats!.countriesByContinent.Europe).toBe(0);
  });

  it('aggregates challenge_results average + total time', async () => {
    const { buildProgressStats } = await import('./progressStats.js');
    const u = await createUser();
    const country = await createCountry({ name: 'Brazil', continent: 'South America' });
    await testDb()
      .insert(challengeResults)
      .values([
        {
          userId: u.id,
          countryId: country.id,
          score: 5,
          totalQuestions: 5,
          timeSeconds: 60,
          xpEarned: 30,
          questionIdsSeen: ['q1', 'q2', 'q3', 'q4', 'q5'],
        },
        {
          userId: u.id,
          countryId: country.id,
          score: 3,
          totalQuestions: 5,
          timeSeconds: 60,
          xpEarned: 20,
          questionIdsSeen: ['q1', 'q2', 'q3', 'q4', 'q5'],
        },
      ]);
    const stats = await buildProgressStats(u.id);
    // Average of (5/5) and (3/5) = 0.8
    expect(stats!.averageChallengeScore).toBeCloseTo(0.8, 5);
    expect(stats!.totalTimeExploringMinutes).toBe(2); // 120s → 2 min
  });

  it('xpToNextLevel reaches 0 at MAX_LEVEL', async () => {
    const { buildProgressStats } = await import('./progressStats.js');
    const u = await createUser();
    await testDb().update(users).set({ xpTotal: 50000 }).where(eq(users.id, u.id));
    const stats = await buildProgressStats(u.id);
    expect(stats!.level).toBe(20);
    expect(stats!.xpToNextLevel).toBe(0);
  });

  it('xpToNextLevel = next-threshold - current', async () => {
    const { buildProgressStats } = await import('./progressStats.js');
    const u = await createUser();
    // Set xp to 150 → level 2 (>=100), needs 100 more for level 3 (>=250)
    await testDb().update(users).set({ xpTotal: 150 }).where(eq(users.id, u.id));
    const stats = await buildProgressStats(u.id);
    expect(stats!.level).toBe(2);
    expect(stats!.xpToNextLevel).toBe(100);
  });

  it('reads counters from users row, level recomputed from xpTotal', async () => {
    const { buildProgressStats } = await import('./progressStats.js');
    const u = await createUser({
      xpTotal: 800,
      level: 1, // intentional drift; helper should recompute to 5
      streakDays: 7,
      challengesCompletedCount: 4,
      perfectScoresCount: 2,
    });
    const stats = await buildProgressStats(u.id);
    expect(stats!.xpTotal).toBe(800);
    expect(stats!.level).toBe(5);
    expect(stats!.streakDays).toBe(7);
    expect(stats!.challengesCompleted).toBe(4);
    expect(stats!.perfectScoresCount).toBe(2);
  });
});
