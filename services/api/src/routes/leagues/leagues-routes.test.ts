// Integration tests for GET /leagues/me. Gated on DATABASE_URL_TEST.

import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import {
  closeTestDb,
  createUser,
  db as testDb,
  initTestDb,
  integrationTestsEnabled,
  truncateAll,
} from '../../__tests__/db.js';
import { leagueMemberships } from '../../db/schema/leagueMemberships.js';
import { leagueWeekId } from '../../services/leagues.js';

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
  const { default: leaguesRoutes } = await import('./index.js');
  ({ signWandoloToken } = await import('../../auth/wandoloJwt.js'));

  app = Fastify();
  await app.register(errorHandler);
  await app.register(authenticatePlugin);
  await app.register(leaguesRoutes);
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

interface MeEnvelope {
  success: boolean;
  data: {
    weekId: string;
    division: string;
    members: Array<{ rank: number; userId: string; weeklyXp: number; isMe: boolean }>;
    myRank: number;
    promoteCount: number;
    relegateCount: number;
  } | null;
}

function authedGet(userId: string, authProvider: string) {
  const token = signWandoloToken({ id: userId, email: null, authProvider });
  return app.inject({ method: 'GET', url: '/leagues/me', headers: { authorization: `Bearer ${token}` } });
}

describe.skipIf(!integrationTestsEnabled)('GET /leagues/me', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'GET', url: '/leagues/me' });
    expect(res.statusCode).toBe(401);
  });

  it('returns null for anonymous callers (not placed in a league)', async () => {
    const anon = await createUser({ authProvider: 'anonymous' });
    const res = await authedGet(anon.id, 'anonymous');
    expect(res.statusCode).toBe(200);
    expect((res.json() as MeEnvelope).data).toBeNull();
  });

  it('lazily places a new registered user in a bronze cohort', async () => {
    const u = await createUser({ authProvider: 'google' });
    const res = await authedGet(u.id, 'google');
    const body = res.json() as MeEnvelope;
    expect(body.data!.division).toBe('bronze');
    expect(body.data!.relegateCount).toBe(0); // bronze can't relegate
    expect(body.data!.promoteCount).toBeGreaterThan(0);
    expect(body.data!.members.map((m) => m.userId)).toEqual([u.id]);
    expect(body.data!.members[0]!.isMe).toBe(true);
    expect(body.data!.myRank).toBe(1);
  });

  it('ranks the cohort by weekly XP desc and flags the caller', async () => {
    const me = await createUser({ authProvider: 'google', displayName: 'Me' });
    const rival = await createUser({ authProvider: 'google', displayName: 'Rival' });
    const week = leagueWeekId(new Date());
    const cohortId = randomUUID();
    await testDb()
      .insert(leagueMemberships)
      .values([
        { userId: me.id, weekId: week, division: 'bronze', cohortId, weeklyXp: 20 },
        { userId: rival.id, weekId: week, division: 'bronze', cohortId, weeklyXp: 80 },
      ]);

    const body = (await authedGet(me.id, 'google')).json() as MeEnvelope;
    expect(body.data!.members.map((m) => m.userId)).toEqual([rival.id, me.id]); // 80 before 20
    expect(body.data!.members.map((m) => m.rank)).toEqual([1, 2]);
    expect(body.data!.myRank).toBe(2);
    expect(body.data!.members.find((m) => m.isMe)!.userId).toBe(me.id);
  });

  it('excludes soft-deleted accounts from the cohort standings', async () => {
    const me = await createUser({ authProvider: 'google' });
    const ghost = await createUser({ authProvider: 'google', deletedAt: new Date() });
    const week = leagueWeekId(new Date());
    const cohortId = randomUUID();
    await testDb()
      .insert(leagueMemberships)
      .values([
        { userId: me.id, weekId: week, division: 'bronze', cohortId, weeklyXp: 5 },
        { userId: ghost.id, weekId: week, division: 'bronze', cohortId, weeklyXp: 99 },
      ]);

    const body = (await authedGet(me.id, 'google')).json() as MeEnvelope;
    expect(body.data!.members.map((m) => m.userId)).toEqual([me.id]); // ghost excluded
    expect(body.data!.myRank).toBe(1);
  });
});
