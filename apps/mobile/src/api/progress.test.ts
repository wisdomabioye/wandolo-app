import { describe, expect, it, vi } from 'vitest';
import { PROGRESS_PATHS } from '@roamer/shared';
import { postExplore } from './progress';

const BASE = 'http://t';

function jsonOk(data: unknown): Response {
  return new Response(JSON.stringify({ success: true, data }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

describe('postExplore', () => {
  it('POSTs body with bearer token and JSON content-type', async () => {
    const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe(`${BASE}${PROGRESS_PATHS.explore}`);
      expect(init?.method).toBe('POST');
      const headers = init?.headers as Record<string, string>;
      expect(headers.Authorization).toBe('Bearer jwt');
      expect(headers['Content-Type']).toBe('application/json');
      expect(JSON.parse(String(init?.body))).toEqual({ countryId: 'BR', completed: true });
      return jsonOk({
        xpEarned: 15,
        newXpTotal: 15,
        newLevel: 1,
        leveledUp: false,
        streakUpdated: true,
        currentStreak: 1,
        unlockedAchievements: [],
        progress: { id: 'p', userId: 'u', countryId: 'c', completed: true },
      });
    }) as unknown as typeof globalThis.fetch;
    const out = await postExplore(
      'jwt',
      { countryId: 'BR', completed: true },
      { baseUrl: BASE, fetch },
    );
    expect(out.xpEarned).toBe(15);
  });
});
