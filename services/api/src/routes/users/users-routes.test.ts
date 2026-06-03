// Integration tests for /users/me (F-13). Real DB (wandolo_test).

import type { FastifyInstance } from 'fastify';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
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
import { challengeResults } from '../../db/schema/challengeResults.js';
import { userAchievements } from '../../db/schema/userAchievements.js';
import { userProgress } from '../../db/schema/userProgress.js';
import { userProgressVisits } from '../../db/schema/userProgressVisits.js';
import { users } from '../../db/schema/users.js';
import { usersDeletionLog } from '../../db/schema/usersDeletionLog.js';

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
  const { default: usersRoutes } = await import('./index.js');
  ({ signWandoloToken } = await import('../../auth/wandoloJwt.js'));

  app = Fastify();
  await app.register(errorHandler);
  await app.register(authenticatePlugin);
  await app.register(usersRoutes);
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

function freshToken(userId: string): string {
  return signWandoloToken({ id: userId, email: null, authProvider: 'anonymous' });
}

/** Mint a token whose `iat` is `agoSeconds` in the past — defeats the F-13
 *  re-auth window. Done by stubbing `Date.now()` while signing. */
function staleToken(userId: string, agoSeconds: number): string {
  const realNow = Date.now;
  const offsetMs = agoSeconds * 1000;
  Date.now = () => realNow() - offsetMs;
  try {
    return signWandoloToken({ id: userId, email: null, authProvider: 'anonymous' });
  } finally {
    Date.now = realNow;
  }
}

async function authed(
  method: 'PATCH' | 'DELETE',
  token: string,
  body?: Record<string, unknown>,
) {
  const headers: Record<string, string> = { authorization: `Bearer ${token}` };
  if (body !== undefined) headers['content-type'] = 'application/json';
  return app.inject({
    method,
    url: '/users/me',
    headers,
    payload: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

describe.skipIf(!integrationTestsEnabled)('PATCH /users/me', () => {
  it('updates displayName and returns refreshed user', async () => {
    const user = await createUser();
    const res = await authed('PATCH', freshToken(user.id), { displayName: 'Globe Trotter' });
    expect(res.statusCode).toBe(200);
    const body = res.json() as {
      success: boolean;
      data: { user: { id: string; displayName: string | null } };
    };
    expect(body.data.user.displayName).toBe('Globe Trotter');
    const [row] = await testDb().select().from(users).where(eq(users.id, user.id));
    expect(row!.displayName).toBe('Globe Trotter');
  });

  it('updates avatarUrl', async () => {
    const user = await createUser();
    const res = await authed('PATCH', freshToken(user.id), {
      avatarUrl: 'https://cdn.example.com/avatars/u1.png',
    });
    expect(res.statusCode).toBe(200);
    const [row] = await testDb().select().from(users).where(eq(users.id, user.id));
    expect(row!.avatarUrl).toBe('https://cdn.example.com/avatars/u1.png');
  });

  it('null displayName clears it', async () => {
    const user = await createUser({ displayName: 'Old' });
    const res = await authed('PATCH', freshToken(user.id), { displayName: null });
    expect(res.statusCode).toBe(200);
    const [row] = await testDb().select().from(users).where(eq(users.id, user.id));
    expect(row!.displayName).toBeNull();
  });

  it('claims a username (normalized to lowercase) — Phase V', async () => {
    const user = await createUser();
    const res = await authed('PATCH', freshToken(user.id), { username: 'GeoMaster' });
    expect(res.statusCode).toBe(200);
    const body = res.json() as { data: { user: { username: string | null } } };
    expect(body.data.user.username).toBe('geomaster');
  });

  it('rejects a username already taken by another user (VALIDATION_ERROR, not 500)', async () => {
    await createUser({ username: 'taken' });
    const user = await createUser();
    const res = await authed('PATCH', freshToken(user.id), { username: 'taken' });
    expect(res.statusCode).toBe(400);
    expect((res.json() as { error: { code: string } }).error.code).toBe('VALIDATION_ERROR');
  });

  it('frees a soft-deleted account’s username for another user to re-claim', async () => {
    const ghost = await createUser({ username: 'ghost' });
    await testDb().update(users).set({ deletedAt: new Date() }).where(eq(users.id, ghost.id));
    // The partial unique index excludes soft-deleted rows → the handle is free.
    const live = await createUser();
    const res = await authed('PATCH', freshToken(live.id), { username: 'ghost' });
    expect(res.statusCode).toBe(200);
    expect((res.json() as { data: { user: { username: string } } }).data.user.username).toBe('ghost');
  });

  it('rejects an invalid username format', async () => {
    const user = await createUser();
    expect((await authed('PATCH', freshToken(user.id), { username: '9bad' })).statusCode).toBe(400);
  });

  it('rejects a profane username (public handle is profanity-gated)', async () => {
    const user = await createUser();
    const res = await authed('PATCH', freshToken(user.id), { username: 'fuckmaps' });
    expect(res.statusCode).toBe(400);
    const body = res.json() as { error: { code: string; field?: string } };
    expect(body.error.code).toBe('VALIDATION_ERROR');
    expect(body.error.field).toBe('username');
  });

  it('does not wipe avatarUrl when only displayName is sent', async () => {
    const user = await createUser({ avatarUrl: 'https://x/y.png' });
    await authed('PATCH', freshToken(user.id), { displayName: 'Keep avatar' });
    const [row] = await testDb().select().from(users).where(eq(users.id, user.id));
    expect(row!.avatarUrl).toBe('https://x/y.png');
  });

  it('empty body → VALIDATION_ERROR', async () => {
    const user = await createUser();
    const res = await authed('PATCH', freshToken(user.id), {});
    expect(res.statusCode).toBe(400);
    const body = res.json() as { success: false; error: { code: string } };
    expect(body.error.code).toBe('VALIDATION_ERROR');
  });

  it('over-length displayName → VALIDATION_ERROR with field (Q-01)', async () => {
    const user = await createUser();
    const res = await authed('PATCH', freshToken(user.id), {
      displayName: 'a'.repeat(51),
    });
    expect(res.statusCode).toBe(400);
    const body = res.json() as { error: { code: string; field?: string } };
    expect(body.error.code).toBe('VALIDATION_ERROR');
    expect(body.error.field).toBe('displayName');
  });

  it('invalid avatarUrl → VALIDATION_ERROR', async () => {
    const user = await createUser();
    const res = await authed('PATCH', freshToken(user.id), { avatarUrl: 'not-a-url' });
    expect(res.statusCode).toBe(400);
  });

  it('requires auth', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: '/users/me',
      headers: { 'content-type': 'application/json' },
      payload: JSON.stringify({ displayName: 'X' }),
    });
    expect(res.statusCode).toBe(401);
  });
});

describe.skipIf(!integrationTestsEnabled)('DELETE /users/me', () => {
  it('soft-deletes the user and cascades downstream rows', async () => {
    const user = await createUser();
    const country = await createCountry({ name: 'Brazil', continent: 'South America' });
    const ach = await createAchievement({ slug: 'a1' });

    const [progress] = await testDb()
      .insert(userProgress)
      .values({ userId: user.id, countryId: country.id })
      .returning();
    await testDb()
      .insert(userProgressVisits)
      .values({ userProgressId: progress!.id });
    await testDb()
      .insert(userAchievements)
      .values({ userId: user.id, achievementId: ach.id });
    await testDb().insert(challengeResults).values({
      userId: user.id,
      countryId: country.id,
      score: 5,
      totalQuestions: 5,
      timeSeconds: 30,
      xpEarned: 30,
      questionIdsSeen: ['q1', 'q2', 'q3', 'q4', 'q5'],
    });

    const res = await authed('DELETE', freshToken(user.id));
    expect(res.statusCode).toBe(200);
    expect((res.json() as { data: { ok: boolean } }).data.ok).toBe(true);

    // User soft-deleted (still present, deletedAt set).
    const [row] = await testDb().select().from(users).where(eq(users.id, user.id));
    expect(row).toBeDefined();
    expect(row!.deletedAt).not.toBeNull();

    // Downstream rows hard-deleted.
    const visits = await testDb()
      .select()
      .from(userProgressVisits)
      .where(eq(userProgressVisits.userProgressId, progress!.id));
    expect(visits).toHaveLength(0);
    const progresses = await testDb()
      .select()
      .from(userProgress)
      .where(eq(userProgress.userId, user.id));
    expect(progresses).toHaveLength(0);
    const aches = await testDb()
      .select()
      .from(userAchievements)
      .where(eq(userAchievements.userId, user.id));
    expect(aches).toHaveLength(0);
    const results = await testDb()
      .select()
      .from(challengeResults)
      .where(eq(challengeResults.userId, user.id));
    expect(results).toHaveLength(0);

    // Q-07 — audit log row written.
    const logRows = await testDb()
      .select()
      .from(usersDeletionLog)
      .where(eq(usersDeletionLog.userId, user.id));
    expect(logRows).toHaveLength(1);
    expect(logRows[0]!.triggeredBy).toBe('self');
  });

  it('rejects with AUTH_REQUIRED when token is older than the re-auth window', async () => {
    const user = await createUser();
    const token = staleToken(user.id, 10 * 60); // 10 min — past the 5 min window
    const res = await authed('DELETE', token);
    expect(res.statusCode).toBe(401);
    const body = res.json() as { success: false; error: { code: string; message: string } };
    expect(body.error.code).toBe('AUTH_REQUIRED');
    expect(body.error.message).toMatch(/recent sign-in/);

    // User row untouched.
    const [row] = await testDb().select().from(users).where(eq(users.id, user.id));
    expect(row!.deletedAt).toBeNull();
  });

  it('subsequent /users/me PATCH on a deleted user → AUTH_REQUIRED', async () => {
    const user = await createUser();
    await authed('DELETE', freshToken(user.id));
    const res = await authed('PATCH', freshToken(user.id), { displayName: 'Zombie' });
    expect(res.statusCode).toBe(401);
  });

  it('requires auth', async () => {
    const res = await app.inject({ method: 'DELETE', url: '/users/me' });
    expect(res.statusCode).toBe(401);
  });
});

describe.skipIf(!integrationTestsEnabled)('GET /users/me/export', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'GET', url: '/users/me/export' });
    expect(res.statusCode).toBe(401);
  });

  it('rejects stale token (> 15 min)', async () => {
    const user = await createUser();
    const token = staleToken(user.id, 20 * 60);
    const res = await app.inject({
      method: 'GET',
      url: '/users/me/export',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.statusCode).toBe(401);
  });

  it('returns the user payload + progress + challenges + achievements', async () => {
    const user = await createUser({ displayName: 'Exporter' });
    const country = await createCountry({ name: 'Brazil', continent: 'South America' });
    const ach = await createAchievement({ slug: 'first-steps' });
    await testDb().insert(userProgress).values({
      userId: user.id,
      countryId: country.id,
      completed: true,
      savedToJournal: true,
      journalNote: 'note',
      journalSavedAt: new Date(),
    });
    await testDb().insert(challengeResults).values({
      userId: user.id,
      countryId: country.id,
      score: 4,
      totalQuestions: 5,
      timeSeconds: 40,
      xpEarned: 25,
      questionIdsSeen: ['q1', 'q2', 'q3', 'q4', 'q5'],
    });
    await testDb()
      .insert(userAchievements)
      .values({ userId: user.id, achievementId: ach.id });

    const res = await app.inject({
      method: 'GET',
      url: '/users/me/export',
      headers: { authorization: `Bearer ${freshToken(user.id)}` },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json() as {
      success: boolean;
      data: {
        user: { displayName: string | null };
        progress: Array<{ countryCode: string; completed: boolean }>;
        challenges: Array<{ score: number }>;
        achievements: Array<{ slug: string }>;
      };
    };
    expect(body.data.user.displayName).toBe('Exporter');
    expect(body.data.progress).toHaveLength(1);
    expect(body.data.progress[0]!.completed).toBe(true);
    expect(body.data.challenges).toHaveLength(1);
    expect(body.data.challenges[0]!.score).toBe(4);
    expect(body.data.achievements.map((a) => a.slug)).toContain('first-steps');
  });
});
