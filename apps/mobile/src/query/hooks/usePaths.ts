// React Query hooks for /paths. Per L-01 mobile wiring.

import { useQuery } from '@tanstack/react-query';
import type { PathDetailResponse, PathsListResponse } from '@wandolo/shared';
import { getPathDetail, getPathsList } from '../../api/paths';
import { readToken } from '../../auth/token';
import { queryKeys } from '../keys';

export const PATHS_STALE_TIME_MS = 5 * 60_000;

export function usePathsList(enabled = true) {
  return useQuery<PathsListResponse>({
    queryKey: queryKeys.paths.list(),
    queryFn: async () => {
      const token = await readToken();
      if (!token) throw new Error('Not authenticated');
      return getPathsList(token);
    },
    staleTime: PATHS_STALE_TIME_MS,
    enabled,
  });
}

export function usePathDetail(idOrSlug: string, enabled = true) {
  return useQuery<PathDetailResponse>({
    queryKey: queryKeys.paths.detail(idOrSlug),
    queryFn: async () => {
      const token = await readToken();
      if (!token) throw new Error('Not authenticated');
      return getPathDetail(token, idOrSlug);
    },
    staleTime: PATHS_STALE_TIME_MS,
    enabled: enabled && idOrSlug.length > 0,
  });
}
