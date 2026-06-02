// Integration tests for /progress routes. Real DB (wandolo_test).
//
// `dailyExploreLimit` is mocked at module level so we can flip the cap
// result per test. The default re-exports the real helper which returns
// `{ allowed: true, remaining: null }` when REDIS_URL is unset (the test
// app's posture), preserving existing test behavior.

import type { FastifyInstance } from 'fastify';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../services/dailyExploreLimit.js', async () => {
  const actual = await vi.importActual<typeof import('../../services/dailyExploreLimit.js')>(
    '../../services/dailyExploreLimit.js',
  );
  return {
    ...actual,
    checkAndConsumeDailyExploration: vi.fn(actual.checkAndConsumeDailyExploration),
  };
});

import { checkAndConsumeDailyExploration } from '../../services/dailyExploreLimit.js';
import {
  closeTestDb,
  createAchievement,
  createCountry,
  createUser,
  db as testDb,
  initTestDb,
  integrationTestsEnabled,
  truncateAll,
} from '../../__tests__/db.js';
import { userProgress } from '../../db/schema/userProgress.js';
import { userProgressVisits } from '../../db/schema/userProgressVisits.js';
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


interface ExploreEnvelope {
  success: boolean;
  data: {
    xpEarned: number;
    newXpTotal: number;
    newLevel: number;
    leveledUp: boolean;
    streakUpdated: boolean;
    currentStreak: number;
    unlockedAchievements: Array<{ id: string; slug: string }>;
    progress: {
      id: string;
      userId: string;
      countryId: string;
      completed: boolean;
    };
    dailyExplorationsRemaining: number | null;
  };
}

async function authedPost(
  userId: string,
  body: Record<string, unknown>,
) {
  const token = signWandoloToken({ id: userId, email: null, authProvider: 'anonymous' });
  return app.inject({
    method: 'POST',
    url: '/progress/explore',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    payload: JSON.stringify(body),
  });
}

describe.skipIf(!integrationTestsEnabled)('POST /progress/explore', () => {
  it('first explore: awards +10 XP, creates progress row, ticks streak, returns envelope', async () => {
    const user = await createUser();
    const country = await createCountry({ name: 'Brazil', continent: 'South America' });

    const res = await authedPost(user.id, { countryId: country.id });
    expect(res.statusCode).toBe(200);
    const body = res.json() as ExploreEnvelope;

    expect(body.data.xpEarned).toBe(10);
    expect(body.data.newXpTotal).toBe(10);
    expect(body.data.newLevel).toBe(1);
    expect(body.data.leveledUp).toBe(false);
    expect(body.data.streakUpdated).toBe(true);
    expect(body.data.currentStreak).toBe(1);
    expect(body.data.progress.completed).toBe(false);
    expect(body.data.progress.userId).toBe(user.id);

    // DB invariants.
    const [u] = await testDb().select().from(users).where(eq(users.id, user.id));
    expect(u!.xpTotal).toBe(10);
    expect(u!.countriesExploredCount).toBe(1);
    expect(u!.continentsTouched).toEqual(['South America']);
    expect(u!.streakDays).toBe(1);

    const visits = await testDb()
      .select()
      .from(userProgressVisits)
      .where(eq(userProgressVisits.userProgressId, body.data.progress.id));
    expect(visits).toHaveLength(1);
  });

  it('rejects a soft-deleted (merged) account — its token cannot write new progress', async () => {
    const user = await createUser();
    const country = await createCountry({ name: 'Ghostland', continent: 'Africa' });
    // A merged anon is soft-deleted; the `isNull(deletedAt)` guard must reject it.
    await testDb().update(users).set({ deletedAt: new Date() }).where(eq(users.id, user.id));

    const res = await authedPost(user.id, { countryId: country.id });
    expect(res.statusCode).toBe(401);
    const prog = await testDb()
      .select()
      .from(userProgress)
      .where(eq(userProgress.userId, user.id));
    expect(prog).toHaveLength(0); // no orphan progress created
  });

  it('re-explore same country: 0 XP, appends a visit, no double-count on counters', async () => {
    const user = await createUser();
    const country = await createCountry({ name: 'Kenya', continent: 'Africa' });

    await authedPost(user.id, { countryId: country.id });
    const res2 = await authedPost(user.id, { countryId: country.id });
    const body = res2.json() as ExploreEnvelope;

    expect(body.data.xpEarned).toBe(0);
    expect(body.data.newXpTotal).toBe(10);

    const [u] = await testDb().select().from(users).where(eq(users.id, user.id));
    expect(u!.countriesExploredCount).toBe(1);

    const visits = await testDb()
      .select()
      .from(userProgressVisits)
      .where(eq(userProgressVisits.userProgressId, body.data.progress.id));
    expect(visits).toHaveLength(2);
  });

  it('completed flag flipping true awards +5 once', async () => {
    const user = await createUser();
    const country = await createCountry({ name: 'Japan', continent: 'Asia' });

    // First: new + completed = +10 + 5 = 15
    const first = await authedPost(user.id, { countryId: country.id, completed: true });
    expect((first.json() as ExploreEnvelope).data.xpEarned).toBe(15);

    // Second: already completed → 0
    const second = await authedPost(user.id, { countryId: country.id, completed: true });
    expect((second.json() as ExploreEnvelope).data.xpEarned).toBe(0);
  });

  it('unlocks A1-style countries_explored=1 achievement on first explore', async () => {
    const user = await createUser();
    const country = await createCountry({ name: 'Mali', continent: 'Africa' });
    const a1 = await createAchievement({
      slug: 'first-steps',
      criteria: { type: 'countries_explored', threshold: 1 },
      xpReward: 25,
    });

    const res = await authedPost(user.id, { countryId: country.id });
    const body = res.json() as ExploreEnvelope;

    expect(body.data.unlockedAchievements.map((a) => a.id)).toEqual([a1.id]);
    // 10 (explore) + 25 (achievement) = 35
    expect(body.data.xpEarned).toBe(35);
    expect(body.data.newXpTotal).toBe(35);
  });

  it('resolves country by ISO alpha-2 code', async () => {
    const user = await createUser();
    const country = await createCountry({
      code: 'BR',
      code3: 'BRA',
      name: 'Brazil',
      continent: 'South America',
    });

    const res = await authedPost(user.id, { countryId: 'br' });
    const body = res.json() as ExploreEnvelope;
    expect(body.data.progress.countryId).toBe(country.id);
  });

  it('returns 404 for unknown country', async () => {
    const user = await createUser();
    const res = await authedPost(user.id, {
      countryId: '00000000-0000-4000-8000-000000000000',
    });
    expect(res.statusCode).toBe(404);
  });

  it('requires auth', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/progress/explore',
      headers: { 'content-type': 'application/json' },
      payload: JSON.stringify({ countryId: 'BR' }),
    });
    expect(res.statusCode).toBe(401);
  });

  it('rejects malformed body with VALIDATION_ERROR', async () => {
    const user = await createUser();
    const res = await authedPost(user.id, { countryId: '' });
    expect(res.statusCode).toBe(400);
    const body = res.json() as { success: false; error: { code: string } };
    expect(body.error.code).toBe('VALIDATION_ERROR');
  });

  it('explore in second continent updates continents_touched', async () => {
    const user = await createUser();
    const africa = await createCountry({ name: 'Egypt', continent: 'Africa' });
    const asia = await createCountry({ name: 'Japan', continent: 'Asia' });

    await authedPost(user.id, { countryId: africa.id });
    await authedPost(user.id, { countryId: asia.id });

    const [u] = await testDb().select().from(users).where(eq(users.id, user.id));
    expect(u!.continentsTouched.sort()).toEqual(['Africa', 'Asia']);
    expect(u!.countriesExploredCount).toBe(2);

    const progressRows = await testDb()
      .select()
      .from(userProgress)
      .where(eq(userProgress.userId, user.id));
    expect(progressRows).toHaveLength(2);
  });

  // ── F-15 cap behavior ──────────────────────────────────────────────────

  it('default test env (no Redis) → dailyExplorationsRemaining is null', async () => {
    const user = await createUser();
    const country = await createCountry({ name: 'Brazil', continent: 'South America' });
    const res = await authedPost(user.id, { countryId: country.id });
    const body = res.json() as ExploreEnvelope;
    expect(body.data.dailyExplorationsRemaining).toBeNull();
  });

  it('cap reached (helper mocked allowed=false) → DAILY_LIMIT_REACHED, no progress row', async () => {
    const user = await createUser();
    const country = await createCountry({ name: 'Brazil', continent: 'South America' });
    vi.mocked(checkAndConsumeDailyExploration).mockResolvedValueOnce({
      allowed: false,
      remaining: 0,
    });
    const res = await authedPost(user.id, { countryId: country.id });
    expect(res.statusCode).toBe(403);
    const body = res.json() as { success: false; error: { code: string } };
    expect(body.error.code).toBe('DAILY_LIMIT_REACHED');

    // No rows were written — the cap check runs before the upsert.
    const progressRows = await testDb()
      .select()
      .from(userProgress)
      .where(eq(userProgress.userId, user.id));
    expect(progressRows).toHaveLength(0);
    const visitRows = await testDb()
      .select()
      .from(userProgressVisits);
    expect(visitRows).toHaveLength(0);
    const [u] = await testDb().select().from(users).where(eq(users.id, user.id));
    expect(u!.xpTotal).toBe(0);
    expect(u!.countriesExploredCount).toBe(0);
  });

  it('cap returns remaining count → response forwards it', async () => {
    const user = await createUser();
    const country = await createCountry({ name: 'Brazil', continent: 'South America' });
    vi.mocked(checkAndConsumeDailyExploration).mockResolvedValueOnce({
      allowed: true,
      remaining: 3,
    });
    const res = await authedPost(user.id, { countryId: country.id });
    const body = res.json() as ExploreEnvelope;
    expect(body.data.dailyExplorationsRemaining).toBe(3);
  });

  it('premium user (mocked unlimited) → remaining null, no cap', async () => {
    const user = await createUser({ isPremium: true });
    const country = await createCountry({ name: 'Brazil', continent: 'South America' });
    vi.mocked(checkAndConsumeDailyExploration).mockResolvedValueOnce({
      allowed: true,
      remaining: null,
    });
    const res = await authedPost(user.id, { countryId: country.id });
    const body = res.json() as ExploreEnvelope;
    expect(body.data.dailyExplorationsRemaining).toBeNull();
    expect(res.statusCode).toBe(200);
  });
});
