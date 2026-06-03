// Integration tests for /weekly-challenge (Phase W). Gated on DATABASE_URL_TEST.

import type { FastifyInstance } from 'fastify';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  WEEKLY_CHALLENGE_QUESTION_COUNT,
  type WeeklyChallengeResponse,
  type WeeklyChallengeSubmitResponse,
} from '@wandolo/shared';
import {
  closeTestDb,
  createChallengeQuestion,
  createCountry,
  createUser,
  initTestDb,
  integrationTestsEnabled,
  truncateAll,
} from '../../__tests__/db.js';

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
  const { default: weeklyRoutes } = await import('./index.js');
  ({ signWandoloToken } = await import('../../auth/wandoloJwt.js'));

  app = Fastify();
  await app.register(errorHandler);
  await app.register(authenticatePlugin);
  await app.register(weeklyRoutes);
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

function authHeader(userId: string): { authorization: string } {
  return {
    authorization: `Bearer ${signWandoloToken({ id: userId, email: null, authProvider: 'google' })}`,
  };
}

/** A bank of 12 questions with varied correct indices → a map of id→correctIndex. */
async function seedBank(): Promise<Map<string, number>> {
  const country = await createCountry({ name: 'Quizland', continent: 'Africa' });
  const map = new Map<string, number>();
  for (let i = 0; i < 12; i += 1) {
    const q = await createChallengeQuestion(country.id, { correctIndex: i % 3 });
    map.set(q.id, q.correctIndex);
  }
  return map;
}

async function getWeekly(userId: string): Promise<WeeklyChallengeResponse> {
  const res = await app.inject({ method: 'GET', url: '/weekly-challenge', headers: authHeader(userId) });
  return (res.json() as { data: WeeklyChallengeResponse }).data;
}

function submit(userId: string, answers: Array<{ questionId: string; answer: number }>) {
  return app.inject({
    method: 'POST',
    url: '/weekly-challenge/submit',
    headers: authHeader(userId),
    payload: { answers },
  });
}

describe.skipIf(!integrationTestsEnabled)('/weekly-challenge', () => {
  it('requires authentication', async () => {
    const res = await app.inject({ method: 'GET', url: '/weekly-challenge' });
    expect(res.statusCode).toBe(401);
  });

  it('serves exactly the weekly question count, with no result yet', async () => {
    await seedBank();
    const user = await createUser();
    const data = await getWeekly(user.id);
    expect(data.questions).toHaveLength(WEEKLY_CHALLENGE_QUESTION_COUNT);
    expect(data.result).toBeNull();
    expect(data.weekId).toMatch(/^\d{4}-W\d{2}$/);
  });

  it('is deterministic — every user gets the same set+order this week', async () => {
    await seedBank();
    const a = await createUser();
    const b = await createUser();
    const va = await getWeekly(a.id);
    const vb = await getWeekly(b.id);
    expect(va.questions.map((q) => q.id)).toEqual(vb.questions.map((q) => q.id));
  });

  it('scores a perfect submit, records it, and reflects it on the next GET', async () => {
    const bank = await seedBank();
    const user = await createUser();
    const served = (await getWeekly(user.id)).questions;
    const answers = served.map((q) => ({ questionId: q.id, answer: bank.get(q.id)! }));

    const res = await submit(user.id, answers);
    expect(res.statusCode).toBe(200);
    const out = (res.json() as { data: WeeklyChallengeSubmitResponse }).data;
    expect(out.score).toBe(WEEKLY_CHALLENGE_QUESTION_COUNT);
    expect(out.stars).toBe(3);
    expect(out.xpEarned).toBeGreaterThan(0);
    expect(out.newXpTotal).toBe(out.xpEarned);

    const after = await getWeekly(user.id);
    expect(after.result?.score).toBe(WEEKLY_CHALLENGE_QUESTION_COUNT);
  });

  it('scores a partial submit (wrong + unanswered are incorrect)', async () => {
    const bank = await seedBank();
    const user = await createUser();
    const served = (await getWeekly(user.id)).questions;
    // First 6 correct, rest wrong/unanswered.
    const answers = served.map((q, i) => ({
      questionId: q.id,
      answer: i < 6 ? bank.get(q.id)! : (bank.get(q.id)! + 1) % 4,
    }));
    const out = (await submit(user.id, answers)).json() as { data: WeeklyChallengeSubmitResponse };
    expect(out.data.score).toBe(6);
  });

  it('rejects a second submit in the same week', async () => {
    const bank = await seedBank();
    const user = await createUser();
    const served = (await getWeekly(user.id)).questions;
    const answers = served.map((q) => ({ questionId: q.id, answer: bank.get(q.id)! }));
    expect((await submit(user.id, answers)).statusCode).toBe(200);
    expect((await submit(user.id, answers)).statusCode).toBe(400);
  });

  it('rejects a submit whose question ids do not match the weekly set (anti-cheat)', async () => {
    await seedBank();
    const user = await createUser();
    const served = (await getWeekly(user.id)).questions;
    // Swap one id for a random uuid.
    const answers = served.map((q, i) => ({
      questionId: i === 0 ? '00000000-0000-0000-0000-000000000000' : q.id,
      answer: 0,
    }));
    expect((await submit(user.id, answers)).statusCode).toBe(400);
  });

  it('rejects a submit with a duplicate question id (wrong distinct count)', async () => {
    await seedBank();
    const user = await createUser();
    const served = (await getWeekly(user.id)).questions;
    const answers = served.map((q) => ({ questionId: q.id, answer: 0 }));
    answers[1]!.questionId = answers[0]!.questionId; // duplicate → 9 distinct
    expect((await submit(user.id, answers)).statusCode).toBe(400);
  });

  it('401s a submit for a token whose user no longer exists', async () => {
    await seedBank();
    const ghost = await createUser();
    const served = (await getWeekly(ghost.id)).questions;
    const answers = served.map((q) => ({ questionId: q.id, answer: 0 }));
    // Use a valid-signature token for a user id that has no DB row.
    const res = await app.inject({
      method: 'POST',
      url: '/weekly-challenge/submit',
      headers: authHeader(randomUUID()),
      payload: { answers },
    });
    expect(res.statusCode).toBe(401);
  });

  it('scales XP with score across the full 10-question set (perfect > half)', async () => {
    // Guards the bug where challengeXp clamped every score 5..10 to one value.
    const bank = await seedBank();
    const ace = await createUser();
    const half = await createUser();
    const served = (await getWeekly(ace.id)).questions; // same set for everyone this week

    const allCorrect = served.map((q) => ({ questionId: q.id, answer: bank.get(q.id)! }));
    const fiveCorrect = served.map((q, i) => ({
      questionId: q.id,
      answer: i < 5 ? bank.get(q.id)! : (bank.get(q.id)! + 1) % 4,
    }));

    const aceOut = (await submit(ace.id, allCorrect)).json() as { data: WeeklyChallengeSubmitResponse };
    const halfOut = (await submit(half.id, fiveCorrect)).json() as { data: WeeklyChallengeSubmitResponse };
    expect(aceOut.data.score).toBe(WEEKLY_CHALLENGE_QUESTION_COUNT);
    expect(halfOut.data.score).toBe(5);
    expect(aceOut.data.xpEarned).toBeGreaterThan(halfOut.data.xpEarned);
  });

  it('never serves an inactive (retired) question', async () => {
    const country = await createCountry({ name: 'Quizland', continent: 'Africa' });
    const active = new Set<string>();
    for (let i = 0; i < WEEKLY_CHALLENGE_QUESTION_COUNT; i += 1) {
      active.add((await createChallengeQuestion(country.id, { correctIndex: 0 })).id);
    }
    const inactive = new Set<string>();
    for (let i = 0; i < 5; i += 1) {
      inactive.add((await createChallengeQuestion(country.id, { correctIndex: 0, isActive: false })).id);
    }
    const served = (await getWeekly((await createUser()).id)).questions;
    expect(served).toHaveLength(WEEKLY_CHALLENGE_QUESTION_COUNT);
    for (const q of served) {
      expect(active.has(q.id)).toBe(true);
      expect(inactive.has(q.id)).toBe(false);
    }
  });

  it('degrades gracefully when the active bank is smaller than the target count', async () => {
    const country = await createCountry({ name: 'Quizland', continent: 'Africa' });
    const bank = new Map<string, number>();
    for (let i = 0; i < 4; i += 1) {
      const q = await createChallengeQuestion(country.id, { correctIndex: i % 3 });
      bank.set(q.id, q.correctIndex);
    }
    const user = await createUser();
    const served = (await getWeekly(user.id)).questions;
    expect(served).toHaveLength(4); // not the full 10

    const answers = served.map((q) => ({ questionId: q.id, answer: bank.get(q.id)! }));
    const out = (await submit(user.id, answers)).json() as { data: WeeklyChallengeSubmitResponse };
    expect(out.data.score).toBe(4);
    expect(out.data.totalQuestions).toBe(4); // reflects the served set, not a hardcoded 10
  });
});
