import { describe, expect, it, vi } from 'vitest';
import { MAX_LIMIT } from '@wandolo/shared';
import { fetchAllPages } from './paginate';

describe('fetchAllPages', () => {
  it('fetches a single page when total fits in one', async () => {
    const fetchPage = vi.fn(async () => ({ items: ['a', 'b'], total: 2 }));
    const items = await fetchAllPages(fetchPage);
    expect(items).toEqual(['a', 'b']);
    expect(fetchPage).toHaveBeenCalledTimes(1);
    expect(fetchPage).toHaveBeenCalledWith(1, MAX_LIMIT);
  });

  it('aggregates every page when total exceeds one page', async () => {
    const total = MAX_LIMIT * 2 + 5; // 3 pages
    const fetchPage = vi.fn(async (page: number) => ({ items: [`p${page}`], total }));
    const items = await fetchAllPages(fetchPage);
    expect(items).toEqual(['p1', 'p2', 'p3']);
    expect(fetchPage).toHaveBeenCalledTimes(3);
    expect(fetchPage.mock.calls.map((c) => c[0])).toEqual([1, 2, 3]);
  });

  it('returns empty for an empty list (still probes page 1 once)', async () => {
    const fetchPage = vi.fn(async () => ({ items: [] as string[], total: 0 }));
    expect(await fetchAllPages(fetchPage)).toEqual([]);
    expect(fetchPage).toHaveBeenCalledTimes(1);
  });
});
