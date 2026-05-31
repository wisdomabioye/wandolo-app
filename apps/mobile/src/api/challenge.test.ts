import { describe, expect, it, vi } from 'vitest';
import { CHALLENGE_PATHS } from '@wandolo/shared';
import { getChallenge, submitChallenge } from './challenge';

const BASE = 'http://t';

function jsonOk(data: unknown): Response {
  return new Response(JSON.stringify({ success: true, data }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

describe('getChallenge', () => {
  it('substitutes :id and attaches bearer', async () => {
    const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe(`${BASE}/countries/BR/challenge`);
      expect(init?.method).toBe('GET');
      expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer jwt');
      return jsonOk({
        countryId: 'c1',
        countryName: 'Brazil',
        questions: [],
        timeLimit: 60,
      });
    }) as unknown as typeof globalThis.fetch;
    const out = await getChallenge('jwt', 'BR', { baseUrl: BASE, fetch });
    expect(out.countryName).toBe('Brazil');
  });
});

describe('submitChallenge', () => {
  it('POSTs JSON body to the submit path with bearer', async () => {
    const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe(`${BASE}${CHALLENGE_PATHS.submit.replace(':id', 'BR')}`);
      expect(init?.method).toBe('POST');
      const headers = init?.headers as Record<string, string>;
      expect(headers.Authorization).toBe('Bearer jwt');
      expect(headers['Content-Type']).toBe('application/json');
      const body = JSON.parse(String(init?.body)) as { timeSeconds: number };
      expect(body.timeSeconds).toBe(30);
      return jsonOk({
        score: 5,
        totalQuestions: 5,
        xpEarned: 30,
        newXpTotal: 30,
        newLevel: 1,
        leveledUp: false,
        unlockedAchievements: [],
        results: [],
      });
    }) as unknown as typeof globalThis.fetch;
    const out = await submitChallenge(
      'jwt',
      'BR',
      {
        timeSeconds: 30,
        answers: [
          { questionId: '11111111-1111-4111-8111-111111111111', answer: 0 },
          { questionId: '22222222-2222-4222-8222-222222222222', answer: 1 },
          { questionId: '33333333-3333-4333-8333-333333333333', answer: 2 },
          { questionId: '44444444-4444-4444-8444-444444444444', answer: 0 },
          { questionId: '55555555-5555-4555-8555-555555555555', answer: 1 },
        ],
      },
      { baseUrl: BASE, fetch },
    );
    expect(out.score).toBe(5);
  });
});
