// Fetch-all-pages helper. The list endpoints cap `limit` at MAX_LIMIT (100), but
// the map (visited countries) + explore globe (explorable countries) need the
// FULL set — there can be more than 100. Pulls page 1, then the rest in parallel.

import { MAX_LIMIT } from '@wandolo/shared';

interface Page<T> {
  items: T[];
  total: number;
}

/** Collect every item across all pages of a paginated list. `fetchPage` takes a
 *  1-based page + page size and returns `{ items, total }`. */
export async function fetchAllPages<T>(
  fetchPage: (page: number, limit: number) => Promise<Page<T>>,
): Promise<T[]> {
  const first = await fetchPage(1, MAX_LIMIT);
  const totalPages = Math.max(1, Math.ceil(first.total / MAX_LIMIT));
  if (totalPages === 1) return first.items;

  const rest = await Promise.all(
    Array.from({ length: totalPages - 1 }, (_, i) => fetchPage(i + 2, MAX_LIMIT)),
  );
  return [first.items, ...rest.map((p) => p.items)].flat();
}
