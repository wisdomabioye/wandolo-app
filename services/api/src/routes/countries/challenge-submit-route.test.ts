// Integration tests for POST /countries/:id/challenge/submit (H-02).

import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { and, eq } from 'drizzle-orm';
import { UNANSWERED_ANSWER } from '@wandolo/shared';
import {
  closeTestDb,
  createAchievement,
  createChallengeQuestion,
  createChallengeResult,
  createCountry,
  createUser,
  db as testDb,
  initTestDb,
  integrationTestsEnabled,
  truncateAll,
} from '../../__tests__/db.js';
import { challengeResults } from '../../db/schema/challengeResults.js';
import { leagueMemberships } from '../../db/schema/leagueMemberships.js';
import { users } from '../../db/schema/users.js';
import { leagueWeekId } from '../../services/leagues.js';

const TEST_JWT_SECRET = 'test-jwt-secret-must-be-at-least-32-chars';

let app: FastifyInstance;
let signWandoloToken!: (typeof import('../../auth/wandoloJwt.js'))['signWandoloToken'];

beforeAll(async () => {
  if (!integrationTestsEnabled) return;
  vi.stubEnv('DATABASE_URL', process.env.DATABASE_URL_TEST!);
  vi.stubEnv('REDIS_URL', ''); // bypass anti-cheat for these tests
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

interface SubmitEnvelope {
  success: boolean;
  data: {
    score: number;
    totalQuestions: number;
    stars: number;
    xpEarned: number;
    newXpTotal: number;
    newLevel: number;
    leveledUp: boolean;
    unlockedAchievements: Array<{ id: string; slug: string }>;
    results: Array<{ questionId: string; correct: boolean; correctAnswer: number }>;
  };
}

async function seedFiveQuestions(countryId: string) {
  const qs = await Promise.all([
    createChallengeQuestion(countryId, { difficulty: 1, correctIndex: 0 }),
    createChallengeQuestion(countryId, { difficulty: 1, correctIndex: 1 }),
    createChallengeQuestion(countryId, { difficulty: 2, correctIndex: 2 }),
    createChallengeQuestion(countryId, { difficulty: 2, correctIndex: 3 }),
    createChallengeQuestion(countryId, { difficulty: 3, correctIndex: 0 }),
  ]);
  return qs;
}

function authedPost(userId: string, path: string, body: unknown, authProvider = 'anonymous') {
  const token = signWandoloToken({ id: userId, email: null, authProvider });
  return app.inject({
    method: 'POST',
    url: path,
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
    },
    payload: JSON.stringify(body),
  });
}

describe.skipIf(!integrationTestsEnabled)('POST /countries/:id/challenge/submit', () => {
  it('requires auth', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/countries/BR/challenge/submit',
      headers: { 'content-type': 'application/json' },
      payload: JSON.stringify({ answers: [], timeSeconds: 0 }),
    });
    expect(res.statusCode).toBe(401);
  });

  it('credits a registered user’s weekly league XP (route → recordLeagueXp wiring)', async () => {
    const user = await createUser({ authProvider: 'google' });
    const country = await createCountry({ name: 'Peru', continent: 'South America' });
    const qs = await seedFiveQuestions(country.id);
    const body = {
      timeSeconds: 40,
      answers: qs.map((q) => ({ questionId: q.id, answer: q.correctIndex })),
    };
    await authedPost(user.id, `/countries/${country.id}/challenge/submit`, body, 'google');

    const [m] = await testDb()
      .select()
      .from(leagueMemberships)
      .where(
        and(
          eq(leagueMemberships.userId, user.id),
          eq(leagueMemberships.weekId, leagueWeekId(new Date())),
        ),
      );
    expect(m!.division).toBe('bronze'); // new user starts in bronze
    expect(m!.weeklyXp).toBe(30); // perfect-challenge XP credited to this week
  });

  it('rejects rapid-fire submits (O-07 anti-cheat rate guard → 429)', async () => {
    const user = await createUser();
    const country = await createCountry({ name: 'Bolivia', continent: 'South America' });
    const qs = await seedFiveQuestions(country.id);
    // Seed the threshold's worth of recent attempts so the next submit crosses it.
    for (let i = 0; i < 5; i += 1) await createChallengeResult(user.id, country.id, 3);

    const body = {
      timeSeconds: 30,
      answers: qs.map((q) => ({ questionId: q.id, answer: q.correctIndex })),
    };
    const res = await authedPost(user.id, `/countries/${country.id}/challenge/submit`, body);
    expect(res.statusCode).toBe(429);
    expect((res.json() as { error: { code: string } }).error.code).toBe('RATE_LIMITED');
  });

  it('scores a perfect 5/5 → 30 XP, bumps perfectScoresCount + challengesCompletedCount', async () => {
    const user = await createUser();
    const country = await createCountry({ name: 'Brazil', continent: 'South America' });
    const qs = await seedFiveQuestions(country.id);

    const body = {
      timeSeconds: 45,
      answers: qs.map((q) => ({ questionId: q.id, answer: q.correctIndex })),
    };
    const res = await authedPost(user.id, `/countries/${country.id}/challenge/submit`, body);
    expect(res.statusCode).toBe(200);
    const env = res.json() as SubmitEnvelope;
    expect(env.data.score).toBe(5);
    expect(env.data.stars).toBe(3); // perfect → 3 stars
    expect(env.data.xpEarned).toBe(30);
    expect(env.data.newXpTotal).toBe(30);
    expect(env.data.results.every((r) => r.correct)).toBe(true);

    const [u] = await testDb().select().from(users).where(eq(users.id, user.id));
    expect(u!.challengesCompletedCount).toBe(1);
    expect(u!.perfectScoresCount).toBe(1);
    expect(u!.xpTotal).toBe(30);

    const [result] = await testDb()
      .select()
      .from(challengeResults)
      .where(eq(challengeResults.userId, user.id));
    expect(result!.score).toBe(5);
    expect(result!.totalQuestions).toBe(5);
    expect(result!.timeSeconds).toBe(45);
    expect(result!.xpEarned).toBe(30);
    expect(result!.questionIdsSeen).toHaveLength(5);
  });

  it('scores an UNANSWERED question (answer -1) as wrong — even when its correct answer is option 0', async () => {
    const user = await createUser();
    const country = await createCountry({ name: 'Chile', continent: 'South America' });
    const qs = await seedFiveQuestions(country.id); // qs[0].correctIndex === 0
    // Q0 left unanswered (-1); every other question answered correctly. The old
    // bug coerced -1 → 0, which equals Q0's correctIndex (0), inflating to 5/5.
    const body = {
      timeSeconds: 60,
      answers: qs.map((q, i) => ({
        questionId: q.id,
        answer: i === 0 ? UNANSWERED_ANSWER : q.correctIndex,
      })),
    };
    const res = await authedPost(user.id, `/countries/${country.id}/challenge/submit`, body);
    expect(res.statusCode).toBe(200);
    const env = res.json() as SubmitEnvelope;
    expect(env.data.score).toBe(4); // NOT 5 — the unanswered question is wrong
    const q0 = env.data.results.find((r) => r.questionId === qs[0]!.id)!;
    expect(q0.correct).toBe(false);
    expect(q0.correctAnswer).toBe(0);
  });

  it('scores a 3/5 → 20 XP, no perfect-score bump', async () => {
    const user = await createUser();
    const country = await createCountry({ name: 'Brazil', continent: 'South America' });
    const qs = await seedFiveQuestions(country.id);

    const body = {
      timeSeconds: 50,
      // First 3 correct, last 2 wrong.
      answers: qs.map((q, i) => ({
        questionId: q.id,
        answer: i < 3 ? q.correctIndex : (q.correctIndex + 1) % q.options.length,
      })),
    };
    const res = await authedPost(user.id, `/countries/${country.id}/challenge/submit`, body);
    const env = res.json() as SubmitEnvelope;
    expect(env.data.score).toBe(3);
    expect(env.data.stars).toBe(1); // 3/5 → 1 star
    expect(env.data.xpEarned).toBe(20);
    const [u] = await testDb().select().from(users).where(eq(users.id, user.id));
    expect(u!.perfectScoresCount).toBe(0);
    expect(u!.challengesCompletedCount).toBe(1);
  });

  it('rejects with VALIDATION_ERROR when a questionId belongs to a different country', async () => {
    const user = await createUser();
    const country = await createCountry({ name: 'Brazil', continent: 'South America' });
    const otherCountry = await createCountry({ name: 'Japan', continent: 'Asia' });
    const localQs = await seedFiveQuestions(country.id);
    // Swap the last question with one from another country.
    const foreign = await createChallengeQuestion(otherCountry.id, { difficulty: 1 });
    const answers = localQs
      .slice(0, 4)
      .map((q) => ({ questionId: q.id, answer: q.correctIndex }))
      .concat([{ questionId: foreign.id, answer: 0 }]);

    const res = await authedPost(user.id, `/countries/${country.id}/challenge/submit`, {
      timeSeconds: 30,
      answers,
    });
    expect(res.statusCode).toBe(400);
    const body = res.json() as { success: false; error: { code: string } };
    expect(body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects with VALIDATION_ERROR when a questionId is unknown', async () => {
    const user = await createUser();
    const country = await createCountry({ name: 'Brazil', continent: 'South America' });
    const qs = await seedFiveQuestions(country.id);
    const answers = qs.slice(0, 4).map((q) => ({ questionId: q.id, answer: q.correctIndex }))
      .concat([{ questionId: '00000000-0000-4000-8000-000000000000', answer: 0 }]);
    const res = await authedPost(user.id, `/countries/${country.id}/challenge/submit`, {
      timeSeconds: 30,
      answers,
    });
    expect(res.statusCode).toBe(400);
  });

  it('rejects with VALIDATION_ERROR when answer count != 5', async () => {
    const user = await createUser();
    const country = await createCountry({ name: 'Brazil', continent: 'South America' });
    const qs = await seedFiveQuestions(country.id);
    const res = await authedPost(user.id, `/countries/${country.id}/challenge/submit`, {
      timeSeconds: 30,
      answers: qs.slice(0, 4).map((q) => ({ questionId: q.id, answer: 0 })),
    });
    expect(res.statusCode).toBe(400);
  });

  it('unlocks an achievement (challenges_completed=1) and adds its XP reward', async () => {
    const user = await createUser();
    const country = await createCountry({ name: 'Brazil', continent: 'South America' });
    const qs = await seedFiveQuestions(country.id);
    const a5 = await createAchievement({
      slug: 'challenge-accepted',
      criteria: { type: 'challenges_completed', threshold: 1 },
      xpReward: 25,
    });
    const body = {
      timeSeconds: 30,
      answers: qs.map((q) => ({ questionId: q.id, answer: q.correctIndex })),
    };
    const res = await authedPost(user.id, `/countries/${country.id}/challenge/submit`, body);
    const env = res.json() as SubmitEnvelope;
    expect(env.data.unlockedAchievements.map((a) => a.id)).toContain(a5.id);
    // 30 (perfect) + 25 (achievement) = 55
    expect(env.data.xpEarned).toBe(55);
    expect(env.data.newXpTotal).toBe(55);
  });

  it('unlocks a star-collection achievement from the current attempt (stars_earned)', async () => {
    const user = await createUser();
    const country = await createCountry({ name: 'Chile', continent: 'South America' });
    const qs = await seedFiveQuestions(country.id);
    const starAch = await createAchievement({
      slug: 'star-collector-test',
      category: 'challenges',
      criteria: { type: 'stars_earned', threshold: 3 },
      xpReward: 50,
    });
    // A perfect attempt = 3 stars, folded into the snapshot → threshold met.
    const body = {
      timeSeconds: 30,
      answers: qs.map((q) => ({ questionId: q.id, answer: q.correctIndex })),
    };
    const res = await authedPost(user.id, `/countries/${country.id}/challenge/submit`, body);
    const env = res.json() as SubmitEnvelope;
    expect(env.data.stars).toBe(3);
    expect(env.data.unlockedAchievements.map((a) => a.id)).toContain(starAch.id);
  });

  it('country must exist (404 on unknown id)', async () => {
    const user = await createUser();
    const res = await authedPost(user.id, '/countries/ZZ/challenge/submit', {
      timeSeconds: 0,
      answers: Array.from({ length: 5 }, () => ({
        questionId: '00000000-0000-4000-8000-000000000000',
        answer: 0,
      })),
    });
    // ZZ is a 2-letter ISO code that doesn't match any country → 404.
    expect(res.statusCode).toBe(404);
  });
});

describe.skipIf(!integrationTestsEnabled)('anti-cheat (REDIS_URL set)', () => {
  // Mock cache module so we can simulate Redis presence + control the
  // active-set contents.
  beforeAll(async () => {
    vi.stubEnv('REDIS_URL', 'redis://test'); // forces anti-cheat path
  });

  it('rejects submission when the active set is missing', async () => {
    // Re-import is unnecessary because we mock cache module dynamically.
    const cache = await import('../../cache.js');
    const spy = vi.spyOn(cache, 'cacheGet').mockResolvedValueOnce(null);
    const user = await createUser();
    const country = await createCountry({ name: 'Brazil', continent: 'South America' });
    const qs = await seedFiveQuestions(country.id);
    const res = await authedPost(user.id, `/countries/${country.id}/challenge/submit`, {
      timeSeconds: 30,
      answers: qs.map((q) => ({ questionId: q.id, answer: q.correctIndex })),
    });
    expect(res.statusCode).toBe(400);
    const body = res.json() as { success: false; error: { code: string; message: string } };
    expect(body.error.code).toBe('VALIDATION_ERROR');
    expect(body.error.message).toMatch(/session/i);
    spy.mockRestore();
  });

  it('rejects submission when a questionId is not in the active set', async () => {
    const cache = await import('../../cache.js');
    const user = await createUser();
    const country = await createCountry({ name: 'Brazil', continent: 'South America' });
    const qs = await seedFiveQuestions(country.id);
    // Active set is the first 4 questions + an unrelated id (excludes qs[4]).
    const activeIds = qs.slice(0, 4).map((q) => q.id).concat('decoy-id');
    const spy = vi.spyOn(cache, 'cacheGet').mockResolvedValueOnce(activeIds);
    const res = await authedPost(user.id, `/countries/${country.id}/challenge/submit`, {
      timeSeconds: 30,
      answers: qs.map((q) => ({ questionId: q.id, answer: q.correctIndex })),
    });
    expect(res.statusCode).toBe(400);
    const body = res.json() as { success: false; error: { code: string } };
    expect(body.error.code).toBe('VALIDATION_ERROR');
    spy.mockRestore();
  });

  it('accepts submission when the active set matches', async () => {
    const cache = await import('../../cache.js');
    const user = await createUser();
    const country = await createCountry({ name: 'Brazil', continent: 'South America' });
    const qs = await seedFiveQuestions(country.id);
    const spy = vi
      .spyOn(cache, 'cacheGet')
      .mockResolvedValueOnce(qs.map((q) => q.id));
    const res = await authedPost(user.id, `/countries/${country.id}/challenge/submit`, {
      timeSeconds: 30,
      answers: qs.map((q) => ({ questionId: q.id, answer: q.correctIndex })),
    });
    expect(res.statusCode).toBe(200);
    spy.mockRestore();
  });
});
