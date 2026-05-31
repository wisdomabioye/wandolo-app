// Integration tests for GET /achievements (I-07).

import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { eq } from 'drizzle-orm';
import {
  closeTestDb,
  createAchievement,
  createUser,
  db as testDb,
  initTestDb,
  integrationTestsEnabled,
  truncateAll,
} from '../../__tests__/db.js';
import { userAchievements } from '../../db/schema/userAchievements.js';
import { users } from '../../db/schema/users.js';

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
  const { default: achievementsRoutes } = await import('./index.js');
  ({ signWandoloToken } = await import('../../auth/wandoloJwt.js'));

  app = Fastify();
  await app.register(errorHandler);
  await app.register(authenticatePlugin);
  await app.register(achievementsRoutes);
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

interface Envelope {
  success: boolean;
  data: {
    items: Array<{
      id: string;
      slug: string;
      unlocked: boolean;
      unlockedAt: string | null;
      progress: number;
    }>;
  };
}

function authedGet(userId: string) {
  const token = signWandoloToken({ id: userId, email: null, authProvider: 'anonymous' });
  return app.inject({
    method: 'GET',
    url: '/achievements',
    headers: { authorization: `Bearer ${token}` },
  });
}

describe.skipIf(!integrationTestsEnabled)('GET /achievements', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'GET', url: '/achievements' });
    expect(res.statusCode).toBe(401);
  });

  it('returns all achievements with locked status + computed progress', async () => {
    const user = await createUser({ countriesExploredCount: 2 });
    await createAchievement({
      slug: 'first-steps',
      criteria: { type: 'countries_explored', threshold: 1 },
    });
    await createAchievement({
      slug: 'getting-started',
      criteria: { type: 'countries_explored', threshold: 5 },
    });
    await createAchievement({
      slug: 'world-curious',
      criteria: { type: 'countries_explored', threshold: 10 },
    });

    const res = await authedGet(user.id);
    expect(res.statusCode).toBe(200);
    const body = res.json() as Envelope;
    expect(body.data.items).toHaveLength(3);
    const bySlug = Object.fromEntries(body.data.items.map((i) => [i.slug, i]));
    // 2 / 1 → progress 100 but not unlocked (no user_achievements row yet)
    expect(bySlug['first-steps']!.progress).toBe(100);
    expect(bySlug['first-steps']!.unlocked).toBe(false);
    // 2 / 5 → 40%
    expect(bySlug['getting-started']!.progress).toBe(40);
    // 2 / 10 → 20%
    expect(bySlug['world-curious']!.progress).toBe(20);
  });

  it('marks user-unlocked achievements as unlocked + 100%', async () => {
    const user = await createUser({ countriesExploredCount: 1 });
    const a = await createAchievement({
      slug: 'first-steps',
      criteria: { type: 'countries_explored', threshold: 1 },
    });
    await testDb()
      .insert(userAchievements)
      .values({ userId: user.id, achievementId: a.id });

    const res = await authedGet(user.id);
    const body = res.json() as Envelope;
    expect(body.data.items[0]!.unlocked).toBe(true);
    expect(body.data.items[0]!.unlockedAt).not.toBeNull();
    expect(body.data.items[0]!.progress).toBe(100);
  });

  it('AUTH_REQUIRED when user no longer exists', async () => {
    const user = await createUser();
    await testDb().update(users).set({ deletedAt: new Date() }).where(eq(users.id, user.id));
    const res = await authedGet(user.id);
    expect(res.statusCode).toBe(401);
  });

  it('returns empty list when no achievements seeded', async () => {
    const user = await createUser();
    const res = await authedGet(user.id);
    const body = res.json() as Envelope;
    expect(body.data.items).toEqual([]);
  });
});
