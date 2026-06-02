// Integration tests for the leagues service (recordLeagueXp + rolloverLeagueWeek).
// Gated on DATABASE_URL_TEST (self-migrates via initTestDb).

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { and, eq } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import {
  closeTestDb,
  createUser,
  db as testDb,
  initTestDb,
  integrationTestsEnabled,
  truncateAll,
} from '../__tests__/db.js';
import { leagueMemberships } from '../db/schema/leagueMemberships.js';

// The service's db() reads DATABASE_URL — point it at the test DB (mirrors the
// route tests) and load the module fresh so it binds to the stubbed env.
let leagueWeekId!: (typeof import('./leagues.js'))['leagueWeekId'];
let recordLeagueXp!: (typeof import('./leagues.js'))['recordLeagueXp'];
let rolloverLeagueWeek!: (typeof import('./leagues.js'))['rolloverLeagueWeek'];
let rolloverDueWeek!: (typeof import('./leagues.js'))['rolloverDueWeek'];
let runLeagueRolloverTick!: (typeof import('../jobs/leagueScheduler.js'))['runLeagueRolloverTick'];

beforeAll(async () => {
  if (!integrationTestsEnabled) return;
  vi.stubEnv('DATABASE_URL', process.env.DATABASE_URL_TEST!);
  vi.stubEnv('REDIS_URL', '');
  vi.resetModules();
  ({ leagueWeekId, recordLeagueXp, rolloverLeagueWeek, rolloverDueWeek } = await import('./leagues.js'));
  ({ runLeagueRolloverTick } = await import('../jobs/leagueScheduler.js'));
  await initTestDb();
});
afterAll(async () => {
  if (!integrationTestsEnabled) return;
  await closeTestDb();
  vi.unstubAllEnvs();
});
beforeEach(async () => {
  if (!integrationTestsEnabled) return;
  await truncateAll();
});

const NOW = new Date('2026-05-25T12:00:00Z'); // a fixed week
const WEEK = (): string => leagueWeekId(NOW);

async function membership(userId: string, weekId: string) {
  const [row] = await testDb()
    .select()
    .from(leagueMemberships)
    .where(and(eq(leagueMemberships.userId, userId), eq(leagueMemberships.weekId, weekId)))
    .limit(1);
  return row;
}
async function rowsForWeek(weekId: string) {
  return testDb().select().from(leagueMemberships).where(eq(leagueMemberships.weekId, weekId));
}

describe.skipIf(!integrationTestsEnabled)('recordLeagueXp', () => {
  it('lazily creates a bronze membership and accumulates weekly XP', async () => {
    const u = await createUser({ authProvider: 'google' });
    await recordLeagueXp({ userId: u.id, xpDelta: 30, authProvider: 'google', now: NOW });
    await recordLeagueXp({ userId: u.id, xpDelta: 12, authProvider: 'google', now: NOW });
    const m = await membership(u.id, WEEK());
    expect(m!.division).toBe('bronze'); // starting division
    expect(m!.weeklyXp).toBe(42); // 30 + 12 accumulated in the same week
  });

  it('is a no-op for anonymous users and non-positive deltas', async () => {
    const anon = await createUser({ authProvider: 'anonymous' });
    const real = await createUser({ authProvider: 'google' });
    await recordLeagueXp({ userId: anon.id, xpDelta: 50, authProvider: 'anonymous', now: NOW });
    await recordLeagueXp({ userId: real.id, xpDelta: 0, authProvider: 'google', now: NOW });
    expect(await membership(anon.id, WEEK())).toBeUndefined();
    expect(await membership(real.id, WEEK())).toBeUndefined();
  });

  it('carries the division forward from the most recent week', async () => {
    const u = await createUser({ authProvider: 'google' });
    // Pretend a prior week left them in gold.
    await testDb()
      .insert(leagueMemberships)
      .values({ userId: u.id, weekId: '2026-W10', division: 'gold', cohortId: randomUUID(), weeklyXp: 0 });
    await recordLeagueXp({ userId: u.id, xpDelta: 5, authProvider: 'google', now: NOW });
    expect((await membership(u.id, WEEK()))!.division).toBe('gold');
  });
});

describe.skipIf(!integrationTestsEnabled)('rolloverLeagueWeek', () => {
  async function seedGoldCohort(xps: number[], weekId: string): Promise<string[]> {
    const cohortId = randomUUID();
    const ids: string[] = [];
    for (const xp of xps) {
      const u = await createUser({ authProvider: 'google' });
      ids.push(u.id);
      await testDb()
        .insert(leagueMemberships)
        .values({ userId: u.id, weekId, division: 'gold', cohortId, weeklyXp: xp });
    }
    return ids;
  }

  it('promotes the top 7 and relegates the bottom 5 of a full cohort', async () => {
    await seedGoldCohort([12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1], '2026-W20');
    const summary = await rolloverLeagueWeek('2026-W20', '2026-W21');
    expect(summary).toMatchObject({ active: 12, dropped: 0, promoted: 7, relegated: 5, stayed: 0 });

    const next = await rowsForWeek('2026-W21');
    expect(next.filter((r) => r.division === 'sapphire')).toHaveLength(7);
    expect(next.filter((r) => r.division === 'silver')).toHaveLength(5);
    expect(next.every((r) => r.weeklyXp === 0)).toBe(true); // fresh week resets XP
  });

  it('drops inactive (0-XP) users instead of carrying them forward (active-only)', async () => {
    // 3-user gold cohort, only one active: the active user is ranked + promoted;
    // the two idle users are dropped (no next-week row) and re-enter on return.
    const [active, idle1, idle2] = await seedGoldCohort([10, 0, 0], '2026-W20');
    const summary = await rolloverLeagueWeek('2026-W20', '2026-W21');
    expect(summary).toMatchObject({ active: 1, dropped: 2, promoted: 1, relegated: 0, stayed: 0 });

    const next = await rowsForWeek('2026-W21');
    expect(next.map((r) => r.userId)).toEqual([active]); // only the active user carried forward
    expect(next[0]!.division).toBe('sapphire'); // and promoted
    expect(next.find((r) => r.userId === idle1 || r.userId === idle2)).toBeUndefined();
  });

  it('is idempotent — re-running does not duplicate next-week memberships', async () => {
    await seedGoldCohort([5, 4, 3], '2026-W20');
    await rolloverLeagueWeek('2026-W20', '2026-W21');
    const after1 = (await rowsForWeek('2026-W21')).length;
    await rolloverLeagueWeek('2026-W20', '2026-W21');
    const after2 = (await rowsForWeek('2026-W21')).length;
    expect(after2).toBe(after1);
  });

  it('excludes soft-deleted users from rollover and carry-forward', async () => {
    const cohortId = randomUUID();
    const live = await createUser({ authProvider: 'google' });
    const deleted = await createUser({ authProvider: 'google', deletedAt: new Date() });
    await testDb()
      .insert(leagueMemberships)
      .values([
        { userId: live.id, weekId: '2026-W20', division: 'gold', cohortId, weeklyXp: 10 },
        { userId: deleted.id, weekId: '2026-W20', division: 'gold', cohortId, weeklyXp: 8 },
      ]);
    const summary = await rolloverLeagueWeek('2026-W20', '2026-W21');
    expect(summary.active).toBe(1); // only the live user is rolled over
    const next = await rowsForWeek('2026-W21');
    expect(next.map((r) => r.userId)).toEqual([live.id]); // deleted account not carried forward
  });
});

describe.skipIf(!integrationTestsEnabled)('rolloverDueWeek', () => {
  async function seedClosingWeek(xps: number[]): Promise<string> {
    const closing = leagueWeekId(new Date(NOW.getTime() - 7 * 24 * 60 * 60 * 1000));
    const cohortId = randomUUID();
    for (const xp of xps) {
      const u = await createUser({ authProvider: 'google' });
      await testDb()
        .insert(leagueMemberships)
        .values({ userId: u.id, weekId: closing, division: 'gold', cohortId, weeklyXp: xp });
    }
    return closing;
  }

  it('rolls over the just-closed week, then no-ops once the marker is written', async () => {
    const closing = await seedClosingWeek([10, 5]);

    const first = await rolloverDueWeek(NOW);
    expect(first.rolledOver).toBe(true);
    expect(first.closingWeekId).toBe(closing);
    expect(await rowsForWeek(WEEK())).toHaveLength(2); // both promoted into next week

    const second = await rolloverDueWeek(NOW);
    expect(second.rolledOver).toBe(false); // marker present → catch-up skips
  });
});

describe.skipIf(!integrationTestsEnabled)('runLeagueRolloverTick', () => {
  it('runs a catch-up rollover without throwing and logs only when it acts', async () => {
    const log = { info: vi.fn(), error: vi.fn() } as unknown as Parameters<
      typeof runLeagueRolloverTick
    >[0];
    await runLeagueRolloverTick(log); // rolls over the (empty) closed week + marks it
    expect((log.error as ReturnType<typeof vi.fn>)).not.toHaveBeenCalled();
    expect((log.info as ReturnType<typeof vi.fn>)).toHaveBeenCalledTimes(1);

    (log.info as ReturnType<typeof vi.fn>).mockClear();
    await runLeagueRolloverTick(log); // marker now present → nothing to do
    expect((log.info as ReturnType<typeof vi.fn>)).not.toHaveBeenCalled();
  });
});
