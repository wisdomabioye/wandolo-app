// Friends data + mutations (Phase V). One query for the whole social graph;
// each mutation invalidates it so the lists refresh after a change.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { FriendRequestAction, FriendsResponse } from '@wandolo/shared';
import {
  getFriends,
  removeFriend,
  respondFriendRequest,
  sendFriendRequest,
} from '../../api/friends';
import { readToken } from '../../auth/token';
import { queryKeys } from '../keys';

export const FRIENDS_STALE_TIME_MS = 60_000;

async function requireToken(): Promise<string> {
  const token = await readToken();
  if (!token) throw new Error('Not authenticated');
  return token;
}

export function useFriends(enabled = true) {
  return useQuery<FriendsResponse>({
    queryKey: queryKeys.friends.all(),
    queryFn: async () => getFriends(await requireToken()),
    staleTime: FRIENDS_STALE_TIME_MS,
    enabled,
  });
}

function useFriendsInvalidatingMutation<TVars>(fn: (token: string, vars: TVars) => Promise<unknown>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (vars: TVars) => fn(await requireToken(), vars),
    onSuccess: () => void qc.invalidateQueries({ queryKey: queryKeys.friends.all() }),
  });
}

export function useSendFriendRequest() {
  return useFriendsInvalidatingMutation((token, username: string) =>
    sendFriendRequest(token, username),
  );
}

export function useRespondFriendRequest() {
  return useFriendsInvalidatingMutation(
    (token, vars: { friendshipId: string; action: FriendRequestAction }) =>
      respondFriendRequest(token, vars.friendshipId, vars.action),
  );
}

export function useRemoveFriend() {
  return useFriendsInvalidatingMutation((token, friendshipId: string) =>
    removeFriend(token, friendshipId),
  );
}
