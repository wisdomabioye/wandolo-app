// Integration tests for GET /countries/:id/challenge (H-01).

import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { eq } from 'drizzle-orm';
import {
  closeTestDb,
  createChallengeQuestion,
  createCountry,
  createUser,
  db as testDb,
  initTestDb,
  integrationTestsEnabled,
  truncateAll,
} from '../../__tests__/db.js';
import { challengeQuestions } from '../../db/schema/challengeQuestions.js';
import { challengeResults } from '../../db/schema/challengeResults.js';

const TEST_JWT_SECRET = 'test-jwt-secret-must-be-at-least-32-chars';

let app: FastifyInstance;
let signWandoloToken!: (typeof import('../../auth/wandoloJwt.js'))['signWandoloToken'];

beforeAll(async () => {
  if (!integrationTestsEnabled) return;
  vi.stubEnv('DATABASE_URL', process.env.DATABASE_URL_TEST!);
  vi.stubEnv('REDIS_URL', '');
  vi.stubEnv('JWT_SECRET', TEST_JWT_SECRET);
  vi.resetModules();

  const Fastify = (await import('fastify')).default;
  const { default: errorHandler } = await import('../../plugins/errorHandler.js');
  const { default: authenticatePlugin } = await import('../../plugins/authenticate.js');
  const { default: countriesRoutes } = await import('./index.js');
  ({ signWandoloToken } = await import('../../auth/wandoloJwt.js'));

  app = Fastify();
  await app.register(errorHandler);
  await app.register(authenticatePlugin);
  await app.register(countriesRoutes);
  await app.ready();
  await initTestDb();
});

afterAll(async () => {
  if (!integrationTestsEnabled) return;
  await app?.close();
  await closeTestDb();
  vi.unstubAllEnvs();
});

beforeEach(async () => {
  if (!integrationTestsEnabled) return;
  await truncateAll();
});

interface ChallengeEnvelope {
  success: boolean;
  data: {
    countryId: string;
    countryName: string;
    questions: Array<{
      id: string;
      countryId: string;
      type: string;
      difficulty: number;
      question: string;
      options: string[];
      imageUrl: string | null;
      explanation: string | null;
      correctIndex?: number; // assertion: this MUST not appear
    }>;
    timeLimit: number;
  };
}

async function seedDifficulties(countryId: string): Promise<void> {
  // Seed an ample, balanced pool so the 2/2/1 split is satisfiable.
  for (let i = 0; i < 4; i++) await createChallengeQuestion(countryId, { difficulty: 1 });
  for (let i = 0; i < 4; i++) await createChallengeQuestion(countryId, { difficulty: 2 });
  for (let i = 0; i < 3; i++) await createChallengeQuestion(countryId, { difficulty: 3 });
}

function authedGet(userId: string, path: string) {
  const token = signWandoloToken({ id: userId, email: null, authProvider: 'anonymous' });
  return app.inject({ method: 'GET', url: path, headers: { authorization: `Bearer ${token}` } });
}

describe.skipIf(!integrationTestsEnabled)('GET /countries/:id/challenge', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'GET', url: '/countries/BR/challenge' });
    expect(res.statusCode).toBe(401);
  });

  it('returns 5 questions with the correct difficulty split and no correctIndex', async () => {
    const user = await createUser();
    const country = await createCountry({ name: 'Brazil', continent: 'South America' });
    await seedDifficulties(country.id);

    const res = await authedGet(user.id, `/countries/${country.id}/challenge`);
    expect(res.statusCode).toBe(200);
    const body = res.json() as ChallengeEnvelope;
    expect(body.data.questions).toHaveLength(5);
    expect(body.data.timeLimit).toBe(60);
    expect(body.data.countryName).toBe('Brazil');

    const counts = { 1: 0, 2: 0, 3: 0 };
    for (const q of body.data.questions) {
      counts[q.difficulty as 1 | 2 | 3] += 1;
      expect(q.correctIndex, 'correctIndex must never be serialized').toBeUndefined();
    }
    expect(counts).toEqual({ 1: 2, 2: 2, 3: 1 });
  });

  it('resolves the country by ISO code', async () => {
    const user = await createUser();
    const country = await createCountry({
      code: 'BR',
      code3: 'BRA',
      name: 'Brazil',
      continent: 'South America',
    });
    await seedDifficulties(country.id);
    const res = await authedGet(user.id, '/countries/BR/challenge');
    expect(res.statusCode).toBe(200);
  });

  it('returns 404 when no active questions exist for the country', async () => {
    const user = await createUser();
    const country = await createCountry({ name: 'Empty', continent: 'Africa' });
    const res = await authedGet(user.id, `/countries/${country.id}/challenge`);
    expect(res.statusCode).toBe(404);
  });

  it('deprioritizes questions seen in recent attempts', async () => {
    const user = await createUser();
    const country = await createCountry({ name: 'Brazil', continent: 'South America' });
    await seedDifficulties(country.id);

    // Record a fake attempt seeding 5 IDs into history.
    const allQs = await testDb()
      .select()
      .from(challengeQuestions)
      .where(eq(challengeQuestions.countryId, country.id));
    const seenIds = allQs.slice(0, 5).map((q) => q.id);
    await testDb().insert(challengeResults).values({
      userId: user.id,
      countryId: country.id,
      score: 3,
      totalQuestions: 5,
      timeSeconds: 45,
      xpEarned: 20,
      questionIdsSeen: seenIds,
    });

    const res = await authedGet(user.id, `/countries/${country.id}/challenge`);
    const body = res.json() as ChallengeEnvelope;
    const returnedIds = new Set(body.data.questions.map((q) => q.id));
    const overlap = seenIds.filter((id) => returnedIds.has(id));
    // With 11 total and 5 seen across mixed difficulties, the picker should
    // strongly prefer unseen — overlap can be at most the bucket-fallback count.
    expect(overlap.length).toBeLessThanOrEqual(2);
  });

  it('skips inactive questions', async () => {
    const user = await createUser();
    const country = await createCountry({ name: 'Brazil', continent: 'South America' });
    await seedDifficulties(country.id);
    // Deactivate all difficulty-3 questions; route should 404 (can't satisfy
    // CHALLENGE_QUESTION_COUNT once we lose 3 questions from the pool of 11
    // — actually pool drops from 11 to 8, still >= 5 so it should still serve
    // 5 by rebalancing. Verify it does NOT 404 and excludes inactives.)
    await testDb()
      .update(challengeQuestions)
      .set({ isActive: false })
      .where(eq(challengeQuestions.countryId, country.id));
    await testDb()
      .update(challengeQuestions)
      .set({ isActive: true })
      .where(eq(challengeQuestions.difficulty, 1));
    const res = await authedGet(user.id, `/countries/${country.id}/challenge`);
    // Only 4 active (all difficulty 1) → pool < 5 → 404.
    expect(res.statusCode).toBe(404);
  });
});
