// Integration tests for GET /progress/challenge-results (H-00). Real DB.

import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { RECENT_CHALLENGE_RESULTS_LIMIT } from '@wandolo/shared';
import {
  closeTestDb,
  createCountry,
  createUser,
  db as testDb,
  initTestDb,
  integrationTestsEnabled,
  truncateAll,
} from '../../__tests__/db.js';
import { challengeResults } from '../../db/schema/challengeResults.js';

const TEST_JWT_SECRET = 'test-jwt-secret-must-be-at-least-32-chars';
const FIVE_QIDS = ['q1', 'q2', 'q3', 'q4', 'q5'];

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
  const { default: challengeResultsRoute } = await import('./challenge-results.js');
  ({ signWandoloToken } = await import('../../auth/wandoloJwt.js'));

  app = Fastify();
  await app.register(errorHandler);
  await app.register(authenticatePlugin);
  await app.register(challengeResultsRoute);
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

function token(userId: string): string {
  return signWandoloToken({ id: userId, email: null, authProvider: 'anonymous' });
}

function get(authToken?: string) {
  return app.inject({
    method: 'GET',
    url: '/progress/challenge-results',
    headers: authToken ? { authorization: `Bearer ${authToken}` } : {},
  });
}

async function seedResult(
  userId: string,
  countryId: string,
  overrides: Partial<typeof challengeResults.$inferInsert> = {},
): Promise<void> {
  await testDb()
    .insert(challengeResults)
    .values({
      userId,
      countryId,
      score: 3,
      totalQuestions: 5,
      timeSeconds: 42,
      xpEarned: 20,
      questionIdsSeen: FIVE_QIDS,
      ...overrides,
    });
}

describe.skipIf(!integrationTestsEnabled)('GET /progress/challenge-results', () => {
  it('requires auth', async () => {
    const res = await get();
    expect(res.statusCode).toBe(401);
  });

  it('returns an empty feed for a user with no attempts', async () => {
    const user = await createUser();
    const res = await get(token(user.id));
    expect(res.statusCode).toBe(200);
    const body = res.json() as { data: { results: unknown[] } };
    expect(body.data.results).toEqual([]);
  });

  it('returns attempts newest-first with the country summary + ISO date', async () => {
    const user = await createUser();
    const country = await createCountry({ name: 'Brazil', continent: 'South America' });

    const older = new Date('2026-05-20T10:00:00Z');
    const newer = new Date('2026-05-24T10:00:00Z');
    await seedResult(user.id, country.id, { score: 2, completedAt: older });
    await seedResult(user.id, country.id, { score: 5, completedAt: newer });

    const res = await get(token(user.id));
    expect(res.statusCode).toBe(200);
    const body = res.json() as {
      data: {
        results: Array<{
          score: number;
          totalQuestions: number;
          completedAt: string;
          country: { code: string; name: string; continent: string };
        }>;
      };
    };

    expect(body.data.results).toHaveLength(2);
    // Newest first.
    expect(body.data.results[0]!.score).toBe(5);
    expect(body.data.results[1]!.score).toBe(2);
    expect(body.data.results[0]!.completedAt).toBe(newer.toISOString());
    expect(body.data.results[0]!.country.name).toBe('Brazil');
    expect(body.data.results[0]!.country.continent).toBe('South America');
    expect(body.data.results[0]!.country.code).toBe(country.code);
  });

  it('only returns the caller\'s own attempts', async () => {
    const me = await createUser();
    const other = await createUser();
    const country = await createCountry();
    await seedResult(other.id, country.id);

    const res = await get(token(me.id));
    expect((res.json() as { data: { results: unknown[] } }).data.results).toEqual([]);
  });

  it('caps the feed at RECENT_CHALLENGE_RESULTS_LIMIT', async () => {
    const user = await createUser();
    const country = await createCountry();
    const overflow = RECENT_CHALLENGE_RESULTS_LIMIT + 3;
    for (let i = 0; i < overflow; i += 1) {
      await seedResult(user.id, country.id, {
        completedAt: new Date(Date.now() - i * 60_000),
      });
    }

    const res = await get(token(user.id));
    const body = res.json() as { data: { results: unknown[] } };
    expect(body.data.results).toHaveLength(RECENT_CHALLENGE_RESULTS_LIMIT);
  });
});
