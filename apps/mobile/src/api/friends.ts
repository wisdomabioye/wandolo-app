// /friends client wrappers (Phase V social). All require an auth token.

import {
  FRIENDS_PATHS,
  type FriendRequestAction,
  type FriendsResponse,
  type SendFriendRequestResponse,
} from '@wandolo/shared';
import { authHeaders, jsonHeaders, request, type ApiClientOptions } from './client';

export async function getFriends(
  token: string,
  opts: ApiClientOptions = {},
): Promise<FriendsResponse> {
  return request<FriendsResponse>(
    FRIENDS_PATHS.list,
    { method: 'GET', headers: authHeaders(token) },
    opts,
  );
}

export async function sendFriendRequest(
  token: string,
  username: string,
  opts: ApiClientOptions = {},
): Promise<SendFriendRequestResponse> {
  return request<SendFriendRequestResponse>(
    FRIENDS_PATHS.requests,
    { method: 'POST', headers: jsonHeaders(token), body: JSON.stringify({ username }) },
    opts,
  );
}

export async function respondFriendRequest(
  token: string,
  friendshipId: string,
  action: FriendRequestAction,
  opts: ApiClientOptions = {},
): Promise<void> {
  await request<{ ok: true }>(
    FRIENDS_PATHS.respond.replace(':id', friendshipId),
    { method: 'POST', headers: jsonHeaders(token), body: JSON.stringify({ action }) },
    opts,
  );
}

export async function removeFriend(
  token: string,
  friendshipId: string,
  opts: ApiClientOptions = {},
): Promise<void> {
  await request<{ ok: true }>(
    FRIENDS_PATHS.remove.replace(':id', friendshipId),
    { method: 'DELETE', headers: authHeaders(token) },
    opts,
  );
}
