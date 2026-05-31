import { describe, expect, it, vi } from 'vitest';
import { PROGRESS_PATHS } from '@wandolo/shared';
import { getProgressStats } from './progressStats';

const BASE = 'http://t';

function jsonOk(data: unknown): Response {
  return new Response(JSON.stringify({ success: true, data }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

describe('getProgressStats', () => {
  it('GETs PROGRESS_PATHS.stats with bearer token', async () => {
    const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe(`${BASE}${PROGRESS_PATHS.stats}`);
      expect(init?.method).toBe('GET');
      const headers = init?.headers as Record<string, string>;
      expect(headers.Authorization).toBe('Bearer jwt');
      return jsonOk({
        xpTotal: 150,
        level: 2,
        xpToNextLevel: 100,
        streakDays: 1,
        countriesExplored: 1,
        countriesByContinent: {
          Africa: 0,
          Asia: 0,
          Europe: 0,
          'North America': 0,
          'South America': 1,
          Oceania: 0,
          Antarctica: 0,
        },
        challengesCompleted: 0,
        perfectScoresCount: 0,
        averageChallengeScore: 0,
        totalTimeExploringMinutes: 0,
      });
    }) as unknown as typeof globalThis.fetch;

    const out = await getProgressStats('jwt', { baseUrl: BASE, fetch });
    expect(out.xpTotal).toBe(150);
    expect(out.level).toBe(2);
    expect(out.countriesByContinent['South America']).toBe(1);
  });
});
