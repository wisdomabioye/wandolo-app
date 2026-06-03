// Integration tests for GET /leaderboard. Mocks the leaderboard service so
// we don't need a live Redis instance.

import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  closeTestDb,
  createFriendship,
  createUser,
  initTestDb,
  integrationTestsEnabled,
  truncateAll,
} from '../../__tests__/db.js';

const TEST_JWT_SECRET = 'test-jwt-secret-must-be-at-least-32-chars';

vi.mock('../../services/leaderboard.js', async () => {
  const actual = await vi.importActual<typeof import('../../services/leaderboard.js')>(
    '../../services/leaderboard.js',
  );
  return {
    ...actual,
    topN: vi.fn(actual.topN),
    rankFor: vi.fn(actual.rankFor),
  };
});

import { rankFor, topN } from '../../services/leaderboard.js';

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
  const { default: leaderboardRoutes } = await import('./index.js');
  ({ signWandoloToken } = await import('../../auth/wandoloJwt.js'));

  app = Fastify();
  await app.register(errorHandler);
  await app.register(authenticatePlugin);
  await app.register(leaderboardRoutes);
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

interface LeaderboardEnvelope {
  success: boolean;
  data: {
    scope: string;
    entries: Array<{
      rank: number;
      userId: string;
      displayName: string;
      xpTotal: number;
    }>;
    caller: { rank: number; xpTotal: number } | null;
  };
}

function authedGet(userId: string, url: string) {
  const token = signWandoloToken({ id: userId, email: null, authProvider: 'google' });
  return app.inject({ method: 'GET', url, headers: { authorization: `Bearer ${token}` } });
}

describe.skipIf(!integrationTestsEnabled)('GET /leaderboard', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'GET', url: '/leaderboard' });
    expect(res.statusCode).toBe(401);
  });

  it('returns top-N + caller rank, falling back to "Explorer #id8" when displayName missing', async () => {
    const caller = await createUser({ displayName: null });
    const u2 = await createUser({ displayName: 'Globe Trotter' });
    const u3 = await createUser({ displayName: null });

    vi.mocked(topN).mockResolvedValueOnce([
      { userId: u2.id, xpTotal: 500 },
      { userId: caller.id, xpTotal: 320 },
      { userId: u3.id, xpTotal: 80 },
    ]);
    vi.mocked(rankFor).mockResolvedValueOnce({ rank: 2, xpTotal: 320 });

    const res = await authedGet(caller.id, '/leaderboard?scope=global&limit=10');
    expect(res.statusCode).toBe(200);
    const body = res.json() as LeaderboardEnvelope;
    expect(body.data.scope).toBe('global');
    expect(body.data.entries).toHaveLength(3);
    expect(body.data.entries[0]!.rank).toBe(1);
    expect(body.data.entries[0]!.displayName).toBe('Globe Trotter');
    expect(body.data.entries[1]!.displayName).toMatch(/^Explorer #/);
    expect(body.data.caller).toEqual({ rank: 2, xpTotal: 320 });
  });

  it('drops a soft-deleted account that lingered on the board, and re-ranks', async () => {
    const caller = await createUser({ displayName: 'Live One' });
    const ghost = await createUser({ displayName: 'Ghost', deletedAt: new Date() });
    const u3 = await createUser({ displayName: 'Live Two' });

    vi.mocked(topN).mockResolvedValueOnce([
      { userId: caller.id, xpTotal: 500 },
      { userId: ghost.id, xpTotal: 400 }, // soft-deleted → must be dropped
      { userId: u3.id, xpTotal: 300 },
    ]);
    vi.mocked(rankFor).mockResolvedValueOnce({ rank: 1, xpTotal: 500 });

    const body = (await authedGet(caller.id, '/leaderboard')).json() as LeaderboardEnvelope;
    expect(body.data.entries.map((e) => e.userId)).toEqual([caller.id, u3.id]); // ghost gone
    expect(body.data.entries.map((e) => e.rank)).toEqual([1, 2]); // re-ranked, no gap
  });

  it('rejects unsupported scopes (incl. the retired weekly board)', async () => {
    const u = await createUser();
    for (const scope of ['alltime', 'weekly']) {
      const res = await authedGet(u.id, `/leaderboard?scope=${scope}`);
      expect(res.statusCode, scope).toBe(400);
    }
  });

  it('rejects oversized limit', async () => {
    const u = await createUser();
    const res = await authedGet(u.id, '/leaderboard?limit=999');
    expect(res.statusCode).toBe(400);
  });

  it('caller=null when user is not on the board', async () => {
    const u = await createUser({ displayName: 'X' });
    vi.mocked(topN).mockResolvedValueOnce([{ userId: u.id, xpTotal: 50 }]);
    vi.mocked(rankFor).mockResolvedValueOnce(null);
    const res = await authedGet(u.id, '/leaderboard');
    const body = res.json() as LeaderboardEnvelope;
    expect(body.data.caller).toBeNull();
  });

  it('returns empty entries when topN is empty (no DB hits attempted)', async () => {
    const u = await createUser();
    vi.mocked(topN).mockResolvedValueOnce([]);
    vi.mocked(rankFor).mockResolvedValueOnce(null);
    const res = await authedGet(u.id, '/leaderboard');
    const body = res.json() as LeaderboardEnvelope;
    expect(body.data.entries).toEqual([]);
  });
});

describe.skipIf(!integrationTestsEnabled)('GET /leaderboard?scope=friends', () => {
  // Friends board is Postgres-backed (no Redis mock needed); it ranks the caller
  // among their accepted friends.
  it('ranks caller + accepted friends by XP; excludes pending, strangers, soft-deleted', async () => {
    const caller = await createUser({ displayName: 'Me', xpTotal: 300 });
    const friendA = await createUser({ displayName: 'Ada', xpTotal: 500 });
    const friendB = await createUser({ displayName: 'Bo', xpTotal: 100 });
    const pending = await createUser({ displayName: 'Pat', xpTotal: 900 });
    const stranger = await createUser({ displayName: 'Stu', xpTotal: 999 });
    const deleted = await createUser({ displayName: 'Gus', xpTotal: 800, deletedAt: new Date() });

    await createFriendship(caller.id, friendA.id); // accepted (default)
    await createFriendship(caller.id, friendB.id);
    await createFriendship(caller.id, deleted.id);
    await createFriendship(caller.id, pending.id, { status: 'pending', requestedBy: caller.id });
    // stranger: no friendship at all

    const res = await authedGet(caller.id, '/leaderboard?scope=friends');
    expect(res.statusCode).toBe(200);
    const body = res.json() as LeaderboardEnvelope;
    expect(body.data.scope).toBe('friends');
    expect(body.data.entries.map((e) => e.userId)).toEqual([friendA.id, caller.id, friendB.id]);
    expect(body.data.entries.map((e) => e.rank)).toEqual([1, 2, 3]);
    expect(body.data.caller).toEqual({ rank: 2, xpTotal: 300 });
    const ids = body.data.entries.map((e) => e.userId);
    expect(ids).not.toContain(pending.id);
    expect(ids).not.toContain(stranger.id);
    expect(ids).not.toContain(deleted.id);
  });

  it('limit pages the entries but caller rank reflects the full standing', async () => {
    const caller = await createUser({ displayName: 'Me', xpTotal: 300 });
    const a = await createUser({ xpTotal: 500 });
    await createFriendship(caller.id, a.id);

    const body = (
      await authedGet(caller.id, '/leaderboard?scope=friends&limit=1')
    ).json() as LeaderboardEnvelope;
    expect(body.data.entries.map((e) => e.userId)).toEqual([a.id]); // only the top entry
    expect(body.data.caller).toEqual({ rank: 2, xpTotal: 300 }); // still 2nd overall
  });

  it('a user with no friends sees only themselves at rank 1', async () => {
    const caller = await createUser({ displayName: 'Solo', xpTotal: 42 });
    const body = (
      await authedGet(caller.id, '/leaderboard?scope=friends')
    ).json() as LeaderboardEnvelope;
    expect(body.data.entries).toHaveLength(1);
    expect(body.data.entries[0]!.userId).toBe(caller.id);
    expect(body.data.caller).toEqual({ rank: 1, xpTotal: 42 });
  });

  it('caller=null when the caller is soft-deleted (token still valid), friends still show', async () => {
    const caller = await createUser({ displayName: 'Ghost', xpTotal: 300, deletedAt: new Date() });
    const friend = await createUser({ displayName: 'Live', xpTotal: 500 });
    await createFriendship(caller.id, friend.id);

    const body = (
      await authedGet(caller.id, '/leaderboard?scope=friends')
    ).json() as LeaderboardEnvelope;
    expect(body.data.caller).toBeNull(); // caller excluded by the live filter
    expect(body.data.entries.map((e) => e.userId)).toEqual([friend.id]);
  });

  it('breaks XP ties deterministically by id', async () => {
    const caller = await createUser({ xpTotal: 100 });
    const a = await createUser({ xpTotal: 100 });
    const b = await createUser({ xpTotal: 100 });
    await createFriendship(caller.id, a.id);
    await createFriendship(caller.id, b.id);

    const expected = [caller.id, a.id, b.id].sort(); // tie → ascending id order
    const body = (
      await authedGet(caller.id, '/leaderboard?scope=friends')
    ).json() as LeaderboardEnvelope;
    expect(body.data.entries.map((e) => e.userId)).toEqual(expected);
  });
});
