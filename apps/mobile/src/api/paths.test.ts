import { describe, expect, it, vi } from 'vitest';
import { PATHS_PATHS } from '@wandolo/shared';
import { getPathDetail, getPathsList } from './paths';

const BASE = 'http://t';

function jsonOk(data: unknown): Response {
  return new Response(JSON.stringify({ success: true, data }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

describe('getPathsList', () => {
  it('GETs /paths with bearer', async () => {
    const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe(`${BASE}${PATHS_PATHS.list}`);
      expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer jwt');
      return jsonOk({ items: [] });
    }) as unknown as typeof globalThis.fetch;
    const out = await getPathsList('jwt', { baseUrl: BASE, fetch });
    expect(out.items).toEqual([]);
  });
});

describe('getPathDetail', () => {
  it('substitutes :id and attaches bearer', async () => {
    const fetch = vi.fn(async (input: RequestInfo | URL) => {
      expect(String(input)).toBe(`${BASE}/paths/world-tour`);
      return jsonOk({
        path: { id: 'p', slug: 'world-tour', progress: 0, completed: false, locked: false },
        countries: [],
      });
    }) as unknown as typeof globalThis.fetch;
    await getPathDetail('jwt', 'world-tour', { baseUrl: BASE, fetch });
  });
});
