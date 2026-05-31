// React Query hook for GET /progress/stats. Per I-05.
//
// Token-required: returns disabled query when no token (Profile screen
// shows a sign-in CTA in that branch).

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  DeleteUserMeResponse,
  ProgressStatsResponse,
  UpdateUserMeRequest,
  UserResponse,
} from '@wandolo/shared';
import { getProgressStats } from '../../api/progressStats';
import { deleteUserMe, patchUserMe } from '../../api/users';
import { readToken } from '../../auth/token';
import { queryKeys } from '../keys';

export const PROGRESS_STATS_STALE_TIME_MS = 30 * 1000;

export function useProgressStats(enabled = true) {
  return useQuery<ProgressStatsResponse>({
    queryKey: queryKeys.progress.stats(),
    queryFn: async () => {
      const token = await readToken();
      if (!token) throw new Error('Not authenticated');
      return getProgressStats(token);
    },
    staleTime: PROGRESS_STATS_STALE_TIME_MS,
    enabled,
  });
}

/** Update displayName / avatarUrl. Invalidates /auth/me + /progress/stats. */
export function useUpdateProfile() {
  const qc = useQueryClient();
  return useMutation<UserResponse, Error, UpdateUserMeRequest>({
    mutationFn: async (body) => {
      const token = await readToken();
      if (!token) throw new Error('Not authenticated');
      return patchUserMe(token, body);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.auth.me() });
      void qc.invalidateQueries({ queryKey: queryKeys.progress.stats() });
    },
  });
}

/** DELETE /users/me. Caller flushes local session on success. */
export function useDeleteAccount() {
  return useMutation<DeleteUserMeResponse, Error, void>({
    mutationFn: async () => {
      const token = await readToken();
      if (!token) throw new Error('Not authenticated');
      return deleteUserMe(token);
    },
  });
}
