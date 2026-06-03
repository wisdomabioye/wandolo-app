import { describe, expect, it, vi } from 'vitest';
import { COUNTRIES_PATHS } from '@wandolo/shared';
import { getCountriesList, getCountryDetail } from './countries';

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

describe('getCountriesList', () => {
  it('GETs base path without query when no filters', async () => {
    const fetch = stubFetch(async (input) => {
      expect(String(input)).toBe(`${BASE}${COUNTRIES_PATHS.list}`);
      return jsonOk({ items: [], total: 0, page: 1, limit: 50, hasMore: false });
    });
    const out = await getCountriesList({}, { baseUrl: BASE, fetch });
    expect(out.total).toBe(0);
  });

  it('serializes a single continent + search + pagination', async () => {
    const fetch = stubFetch(async (input) => {
      const url = new URL(String(input));
      expect(url.searchParams.getAll('continent')).toEqual(['Asia']);
      expect(url.searchParams.get('search')).toBe('japan');
      expect(url.searchParams.get('page')).toBe('2');
      expect(url.searchParams.get('limit')).toBe('10');
      return jsonOk({ items: [], total: 0, page: 2, limit: 10, hasMore: false });
    });
    await getCountriesList(
      { continent: ['Asia'], search: 'japan', page: 2, limit: 10 },
      { baseUrl: BASE, fetch },
    );
  });

  it('serializes MULTIPLE continents as repeated keys', async () => {
    const fetch = stubFetch(async (input) => {
      const url = new URL(String(input));
      expect(url.searchParams.getAll('continent')).toEqual(['Africa', 'Asia']);
      return jsonOk({ items: [], total: 0, page: 1, limit: 50, hasMore: false });
    });
    await getCountriesList({ continent: ['Africa', 'Asia'] }, { baseUrl: BASE, fetch });
  });
});

describe('getCountryDetail', () => {
  it('substitutes :id and omits auth when no token', async () => {
    const fetch = stubFetch(async (input, init) => {
      expect(String(input)).toBe(`${BASE}/countries/BR`);
      expect((init?.headers as Record<string, string> | undefined)?.Authorization).toBeUndefined();
      return jsonOk({ country: {}, userProgress: null });
    });
    await getCountryDetail('BR', undefined, { baseUrl: BASE, fetch });
  });

  it('attaches bearer token when provided', async () => {
    const fetch = stubFetch(async (_input, init) => {
      expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer jwt');
      return jsonOk({ country: {}, userProgress: null });
    });
    await getCountryDetail('BR', 'jwt', { baseUrl: BASE, fetch });
  });
});
