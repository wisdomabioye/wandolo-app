// Integration tests for GET /progress/stats (I-05).

import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  closeTestDb,
  createCountry,
  createUser,
  db as testDb,
  initTestDb,
  integrationTestsEnabled,
  truncateAll,
} from '../../__tests__/db.js';
import { userProgress } from '../../db/schema/userProgress.js';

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
  const { default: progressRoutes } = await import('./index.js');
  ({ signWandoloToken } = await import('../../auth/wandoloJwt.js'));

  app = Fastify();
  await app.register(errorHandler);
  await app.register(authenticatePlugin);
  await app.register(progressRoutes);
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

interface StatsEnvelope {
  success: boolean;
  data: {
    xpTotal: number;
    level: number;
    xpToNextLevel: number;
    streakDays: number;
    countriesExplored: number;
    countriesByContinent: Record<string, number>;
    challengesCompleted: number;
    perfectScoresCount: number;
    averageChallengeScore: number;
    totalTimeExploringMinutes: number;
  };
}

describe.skipIf(!integrationTestsEnabled)('GET /progress/stats', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'GET', url: '/progress/stats' });
    expect(res.statusCode).toBe(401);
  });

  it('returns the stats payload for an authenticated user', async () => {
    const user = await createUser({ xpTotal: 150, streakDays: 3 });
    const country = await createCountry({ name: 'Brazil', continent: 'South America' });
    await testDb()
      .insert(userProgress)
      .values({ userId: user.id, countryId: country.id });

    const token = signWandoloToken({
      id: user.id,
      email: null,
      authProvider: 'anonymous',
    });
    const res = await app.inject({
      method: 'GET',
      url: '/progress/stats',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json() as StatsEnvelope;
    expect(body.data.xpTotal).toBe(150);
    expect(body.data.level).toBe(2);
    expect(body.data.xpToNextLevel).toBe(100);
    expect(body.data.streakDays).toBe(3);
    expect(body.data.countriesExplored).toBe(1);
    expect(body.data.countriesByContinent['South America']).toBe(1);
    expect(body.data.countriesByContinent.Africa).toBe(0);
  });

  it('returns AUTH_REQUIRED when the user no longer exists (token verifies, row missing)', async () => {
    const token = signWandoloToken({
      id: '00000000-0000-4000-8000-000000000000',
      email: null,
      authProvider: 'anonymous',
    });
    const res = await app.inject({
      method: 'GET',
      url: '/progress/stats',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.statusCode).toBe(401);
    const body = res.json() as { success: false; error: { code: string } };
    expect(body.error.code).toBe('AUTH_REQUIRED');
  });
});
