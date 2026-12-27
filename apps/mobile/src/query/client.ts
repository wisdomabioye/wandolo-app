// React Query client. Every query reads local data (the bundled or downloaded
// catalog and the progress store), so there is nothing to persist or retry,
// and no reason to wait for a network.

import { QueryClient } from '@tanstack/react-query';

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        networkMode: 'always',
        refetchOnWindowFocus: false,
        // The review screen reads the last challenge result back from the cache.
        gcTime: 30 * 60_000,
      },
      mutations: { retry: false, networkMode: 'always' },
    },
  });
}
