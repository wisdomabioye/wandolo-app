// Pull-to-refresh wiring for a React Query screen. Returns props for a
// <RefreshControl>; drives the spinner off a local flag so it shows for the
// whole refetch (not just the network leg) and always clears.

import { useCallback, useState } from 'react';

export interface PullRefresh {
  refreshing: boolean;
  onRefresh: () => void;
}

/** `refetch` is typically a React Query `refetch` (or a function that runs
 *  several). The returned `onRefresh` is fire-and-forget — the spinner clears
 *  when the promise settles, success or failure. */
export function usePullRefresh(refetch: () => Promise<unknown>): PullRefresh {
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(() => {
    setRefreshing(true);
    void Promise.resolve(refetch()).finally(() => setRefreshing(false));
  }, [refetch]);
  return { refreshing, onRefresh };
}
