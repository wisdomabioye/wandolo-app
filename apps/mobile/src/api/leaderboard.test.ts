import { describe, expect, it, vi } from 'vitest';
import { LEADERBOARD_PATHS } from '@wandolo/shared';
import { getLeaderboard } from './leaderboard';

const BASE = 'http://t';

function jsonOk(data: unknown): Response {
  return new Response(JSON.stringify({ success: true, data }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

describe('getLeaderboard', () => {
  it('GETs with bearer + scope+limit serialised', async () => {
    const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input));
      expect(url.pathname).toBe(LEADERBOARD_PATHS.list);
      expect(url.searchParams.get('scope')).toBe('weekly');
      expect(url.searchParams.get('limit')).toBe('30');
      expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer jwt');
      return jsonOk({ scope: 'weekly', entries: [], caller: null });
    }) as unknown as typeof globalThis.fetch;
    const out = await getLeaderboard(
      'jwt',
      { scope: 'weekly', limit: 30 },
      { baseUrl: BASE, fetch },
    );
    expect(out.scope).toBe('weekly');
  });
});
