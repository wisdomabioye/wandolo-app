import { describe, expect, it, vi } from 'vitest';
import { DAILY_PATHS } from '@wandolo/shared';
import { getDailyDiscovery } from './daily';

const BASE = 'http://t';

function jsonOk(data: unknown): Response {
  return new Response(JSON.stringify({ success: true, data }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

describe('getDailyDiscovery', () => {
  it('GETs DAILY_PATHS.today without auth by default', async () => {
    const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe(`${BASE}${DAILY_PATHS.today}`);
      expect((init?.headers as Record<string, string> | undefined)?.Authorization).toBeUndefined();
      return jsonOk({
        date: '2026-05-23',
        country: { id: 'c1' },
        headline: null,
        previewFact: 'fact',
        userExplored: false,
      });
    }) as unknown as typeof globalThis.fetch;
    const out = await getDailyDiscovery(undefined, { baseUrl: BASE, fetch });
    expect(out.userExplored).toBe(false);
  });

  it('attaches bearer when token provided', async () => {
    const fetch = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer jwt');
      return jsonOk({
        date: '2026-05-23',
        country: { id: 'c1' },
        headline: null,
        previewFact: 'fact',
        userExplored: true,
      });
    }) as unknown as typeof globalThis.fetch;
    const out = await getDailyDiscovery('jwt', { baseUrl: BASE, fetch });
    expect(out.userExplored).toBe(true);
  });
});
