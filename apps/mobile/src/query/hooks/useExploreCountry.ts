// React Query mutation hook for POST /progress/explore. Per F-04 contract.
//
// On success: invalidates the entire `['countries','detail']` cache prefix
// (the same country may have been cached under UUID / alpha-2 / alpha-3
// keys, and only the server knows which client used which form) plus the
// `/auth/me` query so XP/level/streak refresh.

import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { ExploreRequest, ExploreResponse } from '@roamer/shared';
import { postExplore } from '../../api/progress';
import { readToken } from '../../auth/token';
import { queryKeys } from '../keys';

export function useExploreCountry() {
  const qc = useQueryClient();
  return useMutation<ExploreResponse, Error, ExploreRequest>({
    mutationFn: async (body) => {
      const token = await readToken();
      if (!token) throw new Error('Not authenticated');
      return postExplore(token, body);
    },
    onSuccess: () => {
      // Prefix-match: nukes detail entries cached under any of the three
      // accepted forms (UUID / alpha-2 / alpha-3). Acceptable over-invalidation —
      // detail queries are per-screen and refetch cheaply.
      void qc.invalidateQueries({ queryKey: queryKeys.countries.detailPrefix() });
      void qc.invalidateQueries({ queryKey: queryKeys.auth.me() });
    },
  });
}
