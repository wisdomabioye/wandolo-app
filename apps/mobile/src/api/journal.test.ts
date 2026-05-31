import { describe, expect, it, vi } from 'vitest';
import { PROGRESS_PATHS } from '@wandolo/shared';
import { getJournalList, postJournalToggle } from './journal';

const BASE = 'http://t';

function jsonOk(data: unknown): Response {
  return new Response(JSON.stringify({ success: true, data }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

describe('postJournalToggle', () => {
  it('POSTs with bearer + JSON body', async () => {
    const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe(`${BASE}${PROGRESS_PATHS.journal}`);
      expect(init?.method).toBe('POST');
      const headers = init?.headers as Record<string, string>;
      expect(headers.Authorization).toBe('Bearer jwt');
      expect(headers['Content-Type']).toBe('application/json');
      expect(JSON.parse(String(init?.body))).toEqual({
        countryId: 'BR',
        note: 'beach',
      });
      return jsonOk({
        progress: { id: 'p', savedToJournal: true, journalNote: 'beach' },
        xpEarned: 3,
        newXpTotal: 3,
        newLevel: 1,
        leveledUp: false,
      });
    }) as unknown as typeof globalThis.fetch;
    const out = await postJournalToggle(
      'jwt',
      { countryId: 'BR', note: 'beach' },
      { baseUrl: BASE, fetch },
    );
    expect(out.xpEarned).toBe(3);
  });
});

describe('getJournalList', () => {
  it('GETs with bearer + serializes pagination', async () => {
    const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input));
      expect(url.pathname).toBe(PROGRESS_PATHS.journal);
      expect(url.searchParams.get('page')).toBe('2');
      expect(url.searchParams.get('limit')).toBe('10');
      expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer jwt');
      return jsonOk({ items: [], total: 0, page: 2, limit: 10, hasMore: false });
    }) as unknown as typeof globalThis.fetch;
    const out = await getJournalList('jwt', { page: 2, limit: 10 }, { baseUrl: BASE, fetch });
    expect(out.total).toBe(0);
  });
});
