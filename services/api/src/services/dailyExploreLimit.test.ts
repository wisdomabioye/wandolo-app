// Unit tests for the F-15 daily-explore cap helper. Mocks the Redis client
// in-line so we don't depend on a running Redis instance.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Build a fake ioredis-like client that records calls in `ops` and serves
// scripted SADD/SCARD replies via `setMulti` / `setScard`.
interface FakeRedis {
  ops: string[];
  setMulti(saddRet: number, scardRet: number): void;
  setScardOnly(ret: number): void;
  scard: ReturnType<typeof vi.fn>;
  srem: ReturnType<typeof vi.fn>;
  multi: ReturnType<typeof vi.fn>;
}

function makeFakeRedis(): FakeRedis {
  const ops: string[] = [];
  let multiSadd = 1;
  let multiScard = 1;
  let scardReply = 0;
  const scard = vi.fn(async (key: string) => {
    ops.push(`scard:${key}`);
    return scardReply;
  });
  const srem = vi.fn(async (key: string, member: string) => {
    ops.push(`srem:${key}:${member}`);
    return 1;
  });
  const multi = vi.fn(() => {
    let pendingSaddMember = '';
    let pendingKey = '';
    const chain = {
      sadd(key: string, member: string) {
        pendingKey = key;
        pendingSaddMember = member;
        ops.push(`sadd:${key}:${member}`);
        return chain;
      },
      expire(key: string, ttl: number) {
        ops.push(`expire:${key}:${ttl}`);
        return chain;
      },
      scard(key: string) {
        ops.push(`multi-scard:${key}`);
        return chain;
      },
      async exec(): Promise<[Error | null, unknown][] | null> {
        // Suppress unused-var noise while keeping the recording above.
        void pendingSaddMember;
        void pendingKey;
        return [
          [null, multiSadd],
          [null, 1],
          [null, multiScard],
        ];
      },
    };
    return chain;
  });
  return {
    ops,
    setMulti(saddRet, scardRet) {
      multiSadd = saddRet;
      multiScard = scardRet;
    },
    setScardOnly(ret) {
      scardReply = ret;
    },
    scard,
    srem,
    multi,
  };
}

// Mock the db/client module BEFORE the helper module evaluates.
const fake = makeFakeRedis();
vi.mock('../db/client.js', () => ({
  redis: () => fake,
}));

import { resetEnvCache } from '../config/env.js';
import { DAILY_FREE_LIMIT, checkAndConsumeDailyExploration } from './dailyExploreLimit.js';

const baseArgs = {
  userId: 'user-1',
  countryId: 'country-1',
  now: new Date('2026-05-24T12:00:00Z'),
};

beforeEach(() => {
  fake.ops.length = 0;
  fake.scard.mockClear();
  fake.srem.mockClear();
  fake.multi.mockClear();
  // Default REDIS_URL on so the helper exercises the Redis path, and ENABLE the
  // cap (it's OFF by default now) so these cases test the active-cap behavior.
  vi.stubEnv('REDIS_URL', 'redis://test');
  vi.stubEnv('EXPLORE_DAILY_LIMIT', String(DAILY_FREE_LIMIT));
  resetEnvCache();
});

afterEach(() => {
  vi.unstubAllEnvs();
  resetEnvCache();
});

describe('checkAndConsumeDailyExploration', () => {
  it('cap DISABLED by default (EXPLORE_DAILY_LIMIT unset) → unlimited even with Redis on', async () => {
    vi.stubEnv('EXPLORE_DAILY_LIMIT', ''); // unset → cap OFF (the V1 default)
    resetEnvCache();
    const result = await checkAndConsumeDailyExploration({
      ...baseArgs,
      isNewExploration: true,
      isPremium: false,
    });
    expect(result).toEqual({ allowed: true, remaining: null });
    expect(fake.multi).not.toHaveBeenCalled(); // short-circuits before Redis
  });

  it('cap disabled when EXPLORE_DAILY_LIMIT=0', async () => {
    vi.stubEnv('EXPLORE_DAILY_LIMIT', '0');
    resetEnvCache();
    const result = await checkAndConsumeDailyExploration({
      ...baseArgs,
      isNewExploration: true,
      isPremium: false,
    });
    expect(result).toEqual({ allowed: true, remaining: null });
    expect(fake.multi).not.toHaveBeenCalled();
  });

  it('premium bypass — no Redis touched, remaining null', async () => {
    const result = await checkAndConsumeDailyExploration({
      ...baseArgs,
      isNewExploration: true,
      isPremium: true,
    });
    expect(result).toEqual({ allowed: true, remaining: null });
    expect(fake.multi).not.toHaveBeenCalled();
    expect(fake.scard).not.toHaveBeenCalled();
  });

  it('Redis unset → cap open, remaining null', async () => {
    vi.stubEnv('REDIS_URL', '');
    const result = await checkAndConsumeDailyExploration({
      ...baseArgs,
      isNewExploration: true,
      isPremium: false,
    });
    expect(result).toEqual({ allowed: true, remaining: null });
    expect(fake.multi).not.toHaveBeenCalled();
  });

  it('free re-visit — SCARD only, no SADD, reports remaining', async () => {
    fake.setScardOnly(2);
    const result = await checkAndConsumeDailyExploration({
      ...baseArgs,
      isNewExploration: false,
      isPremium: false,
    });
    expect(result).toEqual({ allowed: true, remaining: DAILY_FREE_LIMIT - 2 });
    expect(fake.scard).toHaveBeenCalledWith('explored:user-1:2026-05-24');
    expect(fake.multi).not.toHaveBeenCalled();
  });

  it('free new explore under cap — SADD + EXPIRE + SCARD, reports remaining', async () => {
    fake.setMulti(1, 3); // SADD added=1, SCARD total=3
    const result = await checkAndConsumeDailyExploration({
      ...baseArgs,
      isNewExploration: true,
      isPremium: false,
    });
    expect(result).toEqual({ allowed: true, remaining: DAILY_FREE_LIMIT - 3 });
    expect(fake.ops).toEqual([
      'sadd:explored:user-1:2026-05-24:country-1',
      'expire:explored:user-1:2026-05-24:172800',
      'multi-scard:explored:user-1:2026-05-24',
    ]);
    expect(fake.srem).not.toHaveBeenCalled();
  });

  it('free new explore at the cap — exactly DAILY_FREE_LIMIT, remaining 0', async () => {
    fake.setMulti(1, DAILY_FREE_LIMIT);
    const result = await checkAndConsumeDailyExploration({
      ...baseArgs,
      isNewExploration: true,
      isPremium: false,
    });
    expect(result).toEqual({ allowed: true, remaining: 0 });
    expect(fake.srem).not.toHaveBeenCalled();
  });

  it('free new explore over cap — SREM rollback, allowed=false', async () => {
    fake.setMulti(1, DAILY_FREE_LIMIT + 1);
    const result = await checkAndConsumeDailyExploration({
      ...baseArgs,
      isNewExploration: true,
      isPremium: false,
    });
    expect(result).toEqual({ allowed: false, remaining: 0 });
    expect(fake.srem).toHaveBeenCalledWith(
      'explored:user-1:2026-05-24',
      'country-1',
    );
  });

  it('free new explore over cap from a stale member — no SREM (we did not add)', async () => {
    // SADD returned 0 (member already present) yet SCARD shows > cap.
    fake.setMulti(0, DAILY_FREE_LIMIT + 1);
    const result = await checkAndConsumeDailyExploration({
      ...baseArgs,
      isNewExploration: true,
      isPremium: false,
    });
    expect(result).toEqual({ allowed: false, remaining: 0 });
    expect(fake.srem).not.toHaveBeenCalled();
  });

  it('uses UTC day in the key', async () => {
    fake.setScardOnly(0);
    await checkAndConsumeDailyExploration({
      ...baseArgs,
      now: new Date('2026-05-24T23:59:59Z'),
      isNewExploration: false,
      isPremium: false,
    });
    expect(fake.scard).toHaveBeenCalledWith('explored:user-1:2026-05-24');
  });
});
