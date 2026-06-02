import { describe, expect, it, vi } from 'vitest';
import { LEAGUES_PATHS, type LeagueMeResponse } from '@wandolo/shared';
import { getMyLeague } from './leagues';

const BASE = 'http://t';

function jsonOk(data: unknown): Response {
  return new Response(JSON.stringify({ success: true, data }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

describe('getMyLeague', () => {
  it('GETs /leagues/me with the bearer token and returns the standings', async () => {
    const payload: LeagueMeResponse = {
      weekId: '2026-W22',
      division: 'gold',
      members: [{ rank: 1, userId: '11111111-1111-4111-8111-111111111111', displayName: 'Me', weeklyXp: 120, isMe: true }],
      myRank: 1,
      promoteCount: 7,
      relegateCount: 5,
    };
    const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input));
      expect(url.pathname).toBe(LEAGUES_PATHS.me);
      expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer jwt');
      return jsonOk(payload);
    }) as unknown as typeof globalThis.fetch;

    const out = await getMyLeague('jwt', { baseUrl: BASE, fetch });
    expect(out).toEqual(payload);
  });

  it('passes through a null payload (anonymous caller, not in a league)', async () => {
    const fetch = vi.fn(async () => jsonOk(null)) as unknown as typeof globalThis.fetch;
    const out = await getMyLeague('jwt', { baseUrl: BASE, fetch });
    expect(out).toBeNull();
  });
});
