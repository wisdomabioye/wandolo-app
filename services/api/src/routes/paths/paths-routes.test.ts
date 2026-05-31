// Integration tests for /paths (L-01).

import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  closeTestDb,
  createChallengeResult,
  createCountry,
  createLearningPath,
  createUser,
  db as testDb,
  initTestDb,
  integrationTestsEnabled,
  truncateAll,
} from '../../__tests__/db.js';
import { learningPaths } from '../../db/schema/learningPaths.js';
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
  const { default: pathsRoutes } = await import('./index.js');
  ({ signWandoloToken } = await import('../../auth/wandoloJwt.js'));

  app = Fastify();
  await app.register(errorHandler);
  await app.register(authenticatePlugin);
  await app.register(pathsRoutes);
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

interface ListEnvelope {
  success: boolean;
  data: {
    items: Array<{
      id: string;
      slug: string;
      progress: number;
      completed: boolean;
      locked: boolean;
      starsEarned: number;
      starsPossible: number;
    }>;
  };
}

interface DetailEnvelope {
  success: boolean;
  data: {
    path: { slug: string; progress: number; completed: boolean; starsEarned: number; starsPossible: number };
    countries: Array<{
      id: string;
      name: string;
      explored: boolean;
      completed: boolean;
      stars: number;
    }>;
  };
}

function authedGet(userId: string, url: string) {
  const token = signWandoloToken({ id: userId, email: null, authProvider: 'anonymous' });
  return app.inject({ method: 'GET', url, headers: { authorization: `Bearer ${token}` } });
}

describe.skipIf(!integrationTestsEnabled)('GET /paths', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'GET', url: '/paths' });
    expect(res.statusCode).toBe(401);
  });

  it('returns active paths with per-user progress (locked=false for non-premium path)', async () => {
    const user = await createUser();
    const c1 = await createCountry({ name: 'A', continent: 'Africa' });
    const c2 = await createCountry({ name: 'B', continent: 'Asia' });
    const c3 = await createCountry({ name: 'C', continent: 'Europe' });
    await createLearningPath([c1.id, c2.id, c3.id], { slug: 'world-tour' });
    await testDb().insert(userProgress).values({
      userId: user.id,
      countryId: c1.id,
      completed: true,
    });
    await testDb().insert(userProgress).values({
      userId: user.id,
      countryId: c2.id,
      completed: false,
    });

    const res = await authedGet(user.id, '/paths');
    expect(res.statusCode).toBe(200);
    const body = res.json() as ListEnvelope;
    expect(body.data.items).toHaveLength(1);
    // 1 of 3 completed → 33% (floor)
    expect(body.data.items[0]!.progress).toBe(33);
    expect(body.data.items[0]!.completed).toBe(false);
    expect(body.data.items[0]!.locked).toBe(false);
  });

  it('locks premium paths for non-premium users; unlocks for premium', async () => {
    const free = await createUser({ isPremium: false });
    const premium = await createUser({ isPremium: true });
    const c1 = await createCountry({ name: 'A', continent: 'Africa' });
    await createLearningPath([c1.id], { slug: 'premium-tour', isPremium: true });

    const freeRes = await authedGet(free.id, '/paths');
    const premiumRes = await authedGet(premium.id, '/paths');
    expect((freeRes.json() as ListEnvelope).data.items[0]!.locked).toBe(true);
    expect((premiumRes.json() as ListEnvelope).data.items[0]!.locked).toBe(false);
  });

  it('reports completed=true when every country in the path is completed', async () => {
    const user = await createUser();
    const c1 = await createCountry({ name: 'A', continent: 'Africa' });
    const c2 = await createCountry({ name: 'B', continent: 'Asia' });
    await createLearningPath([c1.id, c2.id], { slug: 'two-step' });
    await testDb().insert(userProgress).values([
      { userId: user.id, countryId: c1.id, completed: true },
      { userId: user.id, countryId: c2.id, completed: true },
    ]);
    const res = await authedGet(user.id, '/paths');
    const body = res.json() as ListEnvelope;
    expect(body.data.items[0]!.progress).toBe(100);
    expect(body.data.items[0]!.completed).toBe(true);
  });

  it('excludes inactive paths', async () => {
    const user = await createUser();
    const c1 = await createCountry({ name: 'A', continent: 'Africa' });
    const p = await createLearningPath([c1.id], { slug: 'hidden' });
    await testDb()
      .update(learningPaths)
      .set({ isActive: false })
      .where(eqId(p.id));
    const res = await authedGet(user.id, '/paths');
    const body = res.json() as ListEnvelope;
    expect(body.data.items).toHaveLength(0);
  });
});

describe.skipIf(!integrationTestsEnabled)('GET /paths/:id', () => {
  it('resolves by slug + returns ordered countries with overlay', async () => {
    const user = await createUser();
    const c1 = await createCountry({ name: 'A', continent: 'Africa' });
    const c2 = await createCountry({ name: 'B', continent: 'Asia' });
    const c3 = await createCountry({ name: 'C', continent: 'Europe' });
    await createLearningPath([c1.id, c2.id, c3.id], { slug: 'world-tour' });
    await testDb().insert(userProgress).values({
      userId: user.id,
      countryId: c2.id,
      completed: false,
    });
    const res = await authedGet(user.id, '/paths/world-tour');
    expect(res.statusCode).toBe(200);
    const body = res.json() as DetailEnvelope;
    expect(body.data.countries.map((c) => c.name)).toEqual(['A', 'B', 'C']);
    expect(body.data.countries[1]!.explored).toBe(true);
    expect(body.data.countries[1]!.completed).toBe(false);
    expect(body.data.countries[0]!.explored).toBe(false);
  });

  it('returns 404 for unknown slug', async () => {
    const user = await createUser();
    const res = await authedGet(user.id, '/paths/no-such-slug');
    expect(res.statusCode).toBe(404);
  });

  it('surfaces best-of challenge stars per node and the path total', async () => {
    const user = await createUser();
    const c1 = await createCountry({ name: 'A', continent: 'Africa' });
    const c2 = await createCountry({ name: 'B', continent: 'Asia' });
    const c3 = await createCountry({ name: 'C', continent: 'Europe' });
    await createLearningPath([c1.id, c2.id, c3.id], { slug: 'world-tour' });
    // c1: two attempts → best (5/5 = 3★) wins over the earlier 2/5 (1★).
    await createChallengeResult(user.id, c1.id, 2);
    await createChallengeResult(user.id, c1.id, 5);
    // c2: one wrong → 2★. c3: never attempted → 0★.
    await createChallengeResult(user.id, c2.id, 4);

    const res = await authedGet(user.id, '/paths/world-tour');
    const body = res.json() as DetailEnvelope;
    expect(body.data.countries.map((c) => c.stars)).toEqual([3, 2, 0]);
    // total = 3 + 2 + 0; possible = 3 countries × 3.
    expect(body.data.path.starsEarned).toBe(5);
    expect(body.data.path.starsPossible).toBe(9);

    // Same totals roll up into the list view.
    const list = (await authedGet(user.id, '/paths')).json() as ListEnvelope;
    expect(list.data.items[0]!.starsEarned).toBe(5);
    expect(list.data.items[0]!.starsPossible).toBe(9);
  });

  it("does not leak another user's stars", async () => {
    const user = await createUser();
    const other = await createUser();
    const c1 = await createCountry({ name: 'A', continent: 'Africa' });
    await createLearningPath([c1.id], { slug: 'solo' });
    await createChallengeResult(other.id, c1.id, 5); // belongs to someone else

    const res = await authedGet(user.id, '/paths/solo');
    const body = res.json() as DetailEnvelope;
    expect(body.data.countries[0]!.stars).toBe(0);
    expect(body.data.path.starsEarned).toBe(0);
  });
});

import { eq } from 'drizzle-orm';
function eqId(id: string) {
  return eq(learningPaths.id, id);
}
