// React Query hook for GET /leagues/me. `null` data = caller isn't in a league
// (anonymous).

import { useQuery } from '@tanstack/react-query';
import type { LeagueMeResponse } from '@wandolo/shared';
import { getMyLeague } from '../../api/leagues';
import { readToken } from '../../auth/token';
import { queryKeys } from '../keys';

export const LEAGUE_STALE_TIME_MS = 30_000;

export function useMyLeague(enabled = true) {
  return useQuery<LeagueMeResponse | null>({
    queryKey: queryKeys.leagues.me(),
    queryFn: async () => {
      const token = await readToken();
      if (!token) throw new Error('Not authenticated');
      return getMyLeague(token);
    },
    staleTime: LEAGUE_STALE_TIME_MS,
    enabled,
  });
}
