import { describe, expect, it, vi } from 'vitest';
import { getWeeklyChallenge, submitWeeklyChallenge } from './weekly-challenge';

function jsonOk(data: unknown): Response {
  return new Response(JSON.stringify({ success: true, data }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

function stubFetch(impl: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>) {
  return vi.fn(impl) as unknown as typeof globalThis.fetch;
}

const BASE = 'http://t';

describe('weekly-challenge api client', () => {
  it('getWeeklyChallenge GETs /weekly-challenge with auth', async () => {
    const fetch = stubFetch(async (input, init) => {
      expect(String(input)).toBe(`${BASE}/weekly-challenge`);
      expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer jwt');
      return jsonOk({ weekId: '2026-W23', questions: [], result: null });
    });
    const out = await getWeeklyChallenge('jwt', { baseUrl: BASE, fetch });
    expect(out.weekId).toBe('2026-W23');
  });

  it('submitWeeklyChallenge POSTs the answers as JSON', async () => {
    const body = { answers: [{ questionId: 'q1', answer: 2 }], timeSeconds: 30 };
    const fetch = stubFetch(async (input, init) => {
      expect(String(input)).toBe(`${BASE}/weekly-challenge/submit`);
      expect(init?.method).toBe('POST');
      expect(JSON.parse(String(init?.body))).toEqual(body);
      return jsonOk({ score: 1, totalQuestions: 10, stars: 1, xpEarned: 5, newXpTotal: 5, newLevel: 1, leveledUp: false, results: [] });
    });
    const out = await submitWeeklyChallenge('jwt', body, { baseUrl: BASE, fetch });
    expect(out.score).toBe(1);
  });
});
