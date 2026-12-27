// Learning paths with progress.

import { useQuery } from '@tanstack/react-query';
import { listPaths, pathDetail, type PathDetailResponse, type PathsListResponse } from '@wandolo/shared';
import { getCatalog } from '../../content/catalog';
import { readProgress } from '../../progress/store';
import { queryKeys } from '../keys';

export function usePathsList() {
  return useQuery<PathsListResponse>({
    queryKey: queryKeys.paths.list(),
    queryFn: () => listPaths(getCatalog(), readProgress()),
  });
}

export function usePathDetail(idOrSlug: string, enabled = true) {
  return useQuery<PathDetailResponse>({
    queryKey: queryKeys.paths.detail(idOrSlug),
    queryFn: () => pathDetail(getCatalog(), readProgress(), idOrSlug),
    enabled: enabled && idOrSlug.length > 0,
  });
}
