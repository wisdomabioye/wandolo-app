// Integration tests for /daily. Real DB (wandolo_test). REDIS_URL stubbed
// empty so the per-request cache path is exercised end-to-end.

import type { FastifyInstance } from 'fastify';
import { eq } from 'drizzle-orm';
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
import { dailyDiscoveries } from '../../db/schema/dailyDiscoveries.js';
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
  const { default: dailyRoutes } = await import('./index.js');
  ({ signWandoloToken } = await import('../../auth/wandoloJwt.js'));

  app = Fastify();
  await app.register(errorHandler);
  await app.register(authenticatePlugin);
  await app.register(dailyRoutes);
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

interface DailyEnvelope {
  success: boolean;
  data: {
    date: string;
    country: { id: string; name: string };
    headline: string | null;
    previewFact: string;
    userExplored: boolean;
  };
}

describe.skipIf(!integrationTestsEnabled)('GET /daily', () => {
  it('lazy-creates a row on first call and returns the same country on second call', async () => {
    await createCountry({ name: 'Brazil', continent: 'South America' });

    const res1 = await app.inject({ method: 'GET', url: '/daily' });
    expect(res1.statusCode).toBe(200);
    const body1 = res1.json() as DailyEnvelope;
    expect(body1.data.country.name).toBe('Brazil');
    expect(body1.data.userExplored).toBe(false);
    expect(body1.data.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(body1.data.previewFact).toContain('Brazil');

    // DB row exists.
    const rows = await testDb()
      .select()
      .from(dailyDiscoveries)
      .where(eq(dailyDiscoveries.featuredDate, body1.data.date));
    expect(rows).toHaveLength(1);

    const res2 = await app.inject({ method: 'GET', url: '/daily' });
    const body2 = res2.json() as DailyEnvelope;
    expect(body2.data.country.id).toBe(body1.data.country.id);
  });

  it('returns the same country for two different (unauthenticated) callers', async () => {
    await createCountry({ name: 'Brazil', continent: 'South America' });
    const a = await app.inject({ method: 'GET', url: '/daily' });
    const b = await app.inject({ method: 'GET', url: '/daily' });
    expect((a.json() as DailyEnvelope).data.country.id).toBe(
      (b.json() as DailyEnvelope).data.country.id,
    );
  });

  it('userExplored=true when the authenticated user has explored today\'s country', async () => {
    const country = await createCountry({ name: 'Brazil', continent: 'South America' });
    const user = await createUser();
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
      url: '/daily',
      headers: { authorization: `Bearer ${token}` },
    });
    const body = res.json() as DailyEnvelope;
    expect(body.data.userExplored).toBe(true);
  });

  it('500 when no active countries exist', async () => {
    const res = await app.inject({ method: 'GET', url: '/daily' });
    expect(res.statusCode).toBe(500);
    const body = res.json() as { success: false; error: { code: string } };
    expect(body.error.code).toBe('INTERNAL_ERROR');
  });

  it('uses a pre-existing dailyDiscoveries row instead of selecting fresh', async () => {
    const country = await createCountry({ name: 'Brazil', continent: 'South America' });
    const today = new Date().toISOString().slice(0, 10);
    await testDb().insert(dailyDiscoveries).values({
      countryId: country.id,
      featuredDate: today,
      headline: 'Editor pick',
      previewFact: 'Editor-supplied fact.',
    });

    const res = await app.inject({ method: 'GET', url: '/daily' });
    const body = res.json() as DailyEnvelope;
    expect(body.data.headline).toBe('Editor pick');
    expect(body.data.previewFact).toBe('Editor-supplied fact.');
  });
});
