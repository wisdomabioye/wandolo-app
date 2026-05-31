// Integration test for awardPathCompletions (L-04). Real DB.

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { and, eq } from 'drizzle-orm';
import { XP_RULES } from '@wandolo/shared';
import {
  closeTestDb,
  createCountry,
  createLearningPath,
  createUser,
  db as testDb,
  initTestDb,
  integrationTestsEnabled,
  truncateAll,
} from '../__tests__/db.js';
import { pathCompletions } from '../db/schema/pathCompletions.js';
import { userProgress } from '../db/schema/userProgress.js';
import { users } from '../db/schema/users.js';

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

describe.skipIf(!integrationTestsEnabled)('awardPathCompletions', () => {
  it('returns [] when the country is not in any active path', async () => {
    const { awardPathCompletions } = await import('./pathCompletion.js');
    const user = await createUser();
    const country = await createCountry({ name: 'Lonely', continent: 'Africa' });
    const out = await awardPathCompletions(user.id, country.id);
    expect(out).toEqual([]);
  });

  it('returns [] when not every country in the path is completed', async () => {
    const { awardPathCompletions } = await import('./pathCompletion.js');
    const user = await createUser();
    const a = await createCountry({ name: 'A', continent: 'Africa' });
    const b = await createCountry({ name: 'B', continent: 'Asia' });
    await createLearningPath([a.id, b.id], { slug: 'two-step' });
    await testDb()
      .insert(userProgress)
      .values({ userId: user.id, countryId: a.id, completed: true });
    const out = await awardPathCompletions(user.id, a.id);
    expect(out).toEqual([]);
  });

  it('awards +100 XP + inserts path_completions row on first completion', async () => {
    const { awardPathCompletions } = await import('./pathCompletion.js');
    const user = await createUser();
    const a = await createCountry({ name: 'A', continent: 'Africa' });
    const b = await createCountry({ name: 'B', continent: 'Asia' });
    const path = await createLearningPath([a.id, b.id], { slug: 'two-step' });
    await testDb().insert(userProgress).values([
      { userId: user.id, countryId: a.id, completed: true },
      { userId: user.id, countryId: b.id, completed: true },
    ]);

    const out = await awardPathCompletions(user.id, b.id);
    expect(out).toHaveLength(1);
    expect(out[0]!.pathSlug).toBe('two-step');
    expect(out[0]!.xpAwarded).toBe(XP_RULES.completeLearningPath);

    const [u] = await testDb().select().from(users).where(eq(users.id, user.id));
    expect(u!.xpTotal).toBe(XP_RULES.completeLearningPath);

    const rows = await testDb()
      .select()
      .from(pathCompletions)
      .where(and(eq(pathCompletions.userId, user.id), eq(pathCompletions.pathId, path.id)));
    expect(rows).toHaveLength(1);
  });

  it('is idempotent — second call after completion does not double-award', async () => {
    const { awardPathCompletions } = await import('./pathCompletion.js');
    const user = await createUser();
    const a = await createCountry({ name: 'A', continent: 'Africa' });
    await createLearningPath([a.id], { slug: 'solo' });
    await testDb()
      .insert(userProgress)
      .values({ userId: user.id, countryId: a.id, completed: true });

    const first = await awardPathCompletions(user.id, a.id);
    const second = await awardPathCompletions(user.id, a.id);
    expect(first).toHaveLength(1);
    expect(second).toEqual([]);
    const [u] = await testDb().select().from(users).where(eq(users.id, user.id));
    expect(u!.xpTotal).toBe(XP_RULES.completeLearningPath);
  });

  it('ignores inactive paths', async () => {
    const { awardPathCompletions } = await import('./pathCompletion.js');
    const user = await createUser();
    const a = await createCountry({ name: 'A', continent: 'Africa' });
    await createLearningPath([a.id], { slug: 'inactive', isActive: false });
    await testDb()
      .insert(userProgress)
      .values({ userId: user.id, countryId: a.id, completed: true });
    const out = await awardPathCompletions(user.id, a.id);
    expect(out).toEqual([]);
  });
});
