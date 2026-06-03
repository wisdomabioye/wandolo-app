// Unit tests for leaderboard helpers. Mocks the redis() client.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

interface FakeRedis {
  zaddCalls: Array<[string, number, string]>;
  zremCalls: Array<[string, string]>;
  topNRet: string[];
  rankRet: number | null;
  scoreRet: string | null;
  zadd: ReturnType<typeof vi.fn>;
  zrem: ReturnType<typeof vi.fn>;
  zrevrange: ReturnType<typeof vi.fn>;
  zrevrank: ReturnType<typeof vi.fn>;
  zscore: ReturnType<typeof vi.fn>;
}

function makeFake(): FakeRedis {
  const fake: FakeRedis = {
    zaddCalls: [],
    zremCalls: [],
    topNRet: [],
    rankRet: null,
    scoreRet: null,
    zadd: vi.fn(),
    zrem: vi.fn(),
    zrevrange: vi.fn(),
    zrevrank: vi.fn(),
    zscore: vi.fn(),
  };
  fake.zadd.mockImplementation(async (key: string, score: number, member: string) => {
    fake.zaddCalls.push([key, score, member]);
    return 1;
  });
  fake.zrem.mockImplementation(async (key: string, member: string) => {
    fake.zremCalls.push([key, member]);
    return 1;
  });
  fake.zrevrange.mockImplementation(async () => fake.topNRet);
  fake.zrevrank.mockImplementation(async () => fake.rankRet);
  fake.zscore.mockImplementation(async () => fake.scoreRet);
  return fake;
}

const fake = makeFake();
vi.mock('../db/client.js', () => ({ redis: () => fake }));

import {
  isoYearWeek,
  keyFor,
  rankFor,
  recordXpForLeaderboard,
  removeFromLeaderboard,
  resolveDisplayName,
  topN,
  LEADERBOARD_GLOBAL_KEY,
} from './leaderboard.js';

beforeEach(() => {
  vi.stubEnv('REDIS_URL', 'redis://test');
  fake.zaddCalls.length = 0;
  fake.zremCalls.length = 0;
  fake.topNRet = [];
  fake.rankRet = null;
  fake.scoreRet = null;
  fake.zadd.mockClear();
  fake.zrem.mockClear();
  fake.zrevrange.mockClear();
  fake.zrevrank.mockClear();
  fake.zscore.mockClear();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('isoYearWeek', () => {
  it.each([
    // Reference dates from the Wikipedia ISO-week article.
    ['2026-01-01', 2026, 1],
    ['2026-05-24', 2026, 21],
    ['2026-12-31', 2026, 53],
    ['2027-01-03', 2026, 53], // still 2026-W53
    ['2027-01-04', 2027, 1],
  ])('returns correct year+week for %s', (iso, year, week) => {
    expect(isoYearWeek(new Date(`${iso}T12:00:00Z`))).toEqual({ year, week });
  });
});

describe('keyFor', () => {
  it('maps the global scope to the global key', () => {
    expect(keyFor('global')).toBe(LEADERBOARD_GLOBAL_KEY);
  });
  it('throws for the friends scope (it is Postgres-backed, not Redis)', () => {
    expect(() => keyFor('friends')).toThrow(/Postgres-backed/);
  });
});

describe('resolveDisplayName', () => {
  it('uses the trimmed display name when present', () => {
    expect(resolveDisplayName('abcdef12-9999', '  Globe Trotter  ')).toBe('Globe Trotter');
  });
  it('falls back to an id-derived handle when the name is null or blank', () => {
    expect(resolveDisplayName('abcdef12rest', null)).toBe('Explorer #abcdef12');
    expect(resolveDisplayName('abcdef12rest', '   ')).toBe('Explorer #abcdef12');
  });
});

describe('recordXpForLeaderboard', () => {
  it('writes the global all-time board for non-anon users (no weekly board)', async () => {
    await recordXpForLeaderboard({ userId: 'u1', xpTotal: 200, authProvider: 'google' });
    expect(fake.zaddCalls).toEqual([[LEADERBOARD_GLOBAL_KEY, 200, 'u1']]);
  });

  it('skips anonymous users', async () => {
    await recordXpForLeaderboard({ userId: 'u1', xpTotal: 200, authProvider: 'anonymous' });
    expect(fake.zaddCalls).toEqual([]);
  });

  it('no-ops when REDIS_URL is unset', async () => {
    vi.stubEnv('REDIS_URL', '');
    await recordXpForLeaderboard({ userId: 'u1', xpTotal: 200, authProvider: 'google' });
    expect(fake.zaddCalls).toEqual([]);
  });

  it('swallows Redis errors', async () => {
    fake.zadd.mockRejectedValueOnce(new Error('boom'));
    await expect(
      recordXpForLeaderboard({ userId: 'u1', xpTotal: 200, authProvider: 'google' }),
    ).resolves.toBeUndefined();
  });
});

describe('removeFromLeaderboard', () => {
  it('zrems from the global board', async () => {
    await removeFromLeaderboard('u1');
    expect(fake.zremCalls).toEqual([[LEADERBOARD_GLOBAL_KEY, 'u1']]);
  });
  it('no-ops when REDIS_URL is unset', async () => {
    vi.stubEnv('REDIS_URL', '');
    await removeFromLeaderboard('u1');
    expect(fake.zremCalls).toEqual([]);
  });
});

describe('topN', () => {
  it('parses [member, score, ...] tuple replies into RankedUser[]', async () => {
    fake.topNRet = ['u1', '300', 'u2', '120', 'u3', '50'];
    const result = await topN('global', 3);
    expect(result).toEqual([
      { userId: 'u1', xpTotal: 300 },
      { userId: 'u2', xpTotal: 120 },
      { userId: 'u3', xpTotal: 50 },
    ]);
  });
  it('returns [] when Redis is unset', async () => {
    vi.stubEnv('REDIS_URL', '');
    expect(await topN('global', 10)).toEqual([]);
  });
  it('returns [] on Redis error', async () => {
    fake.zrevrange.mockRejectedValueOnce(new Error('boom'));
    expect(await topN('global', 10)).toEqual([]);
  });
});

describe('rankFor', () => {
  it('converts zero-indexed rank to 1-based + parses score', async () => {
    fake.rankRet = 2;
    fake.scoreRet = '420';
    expect(await rankFor('global', 'u1')).toEqual({ rank: 3, xpTotal: 420 });
  });
  it('returns null when user not on the board', async () => {
    fake.rankRet = null;
    fake.scoreRet = null;
    expect(await rankFor('global', 'u1')).toBeNull();
  });
  it('returns null when Redis is unset', async () => {
    vi.stubEnv('REDIS_URL', '');
    expect(await rankFor('global', 'u1')).toBeNull();
  });
});
