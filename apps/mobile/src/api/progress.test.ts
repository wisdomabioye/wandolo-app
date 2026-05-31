import { describe, expect, it, vi } from 'vitest';
import { PROGRESS_PATHS } from '@wandolo/shared';
import { getRecentChallengeResults, postExplore } from './progress';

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

describe('getRecentChallengeResults', () => {
  it('GETs the feed with a bearer token and unwraps the envelope', async () => {
    const results = [
      {
        id: '11111111-1111-1111-1111-111111111111',
        country: {
          id: '22222222-2222-2222-2222-222222222222',
          code: 'BR',
          name: 'Brazil',
          continent: 'South America',
          flagUrl: null,
          heroImageUrl: null,
        },
        score: 4,
        totalQuestions: 5,
        timeSeconds: 33,
        xpEarned: 25,
        completedAt: '2026-05-24T10:00:00.000Z',
      },
    ];
    const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe(`${BASE}${PROGRESS_PATHS.challengeResults}`);
      expect(init?.method).toBe('GET');
      const headers = init?.headers as Record<string, string>;
      expect(headers.Authorization).toBe('Bearer jwt');
      return jsonOk({ results });
    }) as unknown as typeof globalThis.fetch;

    const out = await getRecentChallengeResults('jwt', { baseUrl: BASE, fetch });
    expect(out.results).toHaveLength(1);
    expect(out.results[0]!.country.name).toBe('Brazil');
    expect(out.results[0]!.score).toBe(4);
  });
});
