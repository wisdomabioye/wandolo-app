// Friends / social request + response schemas (Phase V).
//
// Discovery is by `username` (the unique handle claimed via PATCH /users/me).
// A friendship is one canonical-pair row; the client never sees `user_a/user_b`
// — only the OTHER party as a `FriendProfile`, plus the request direction
// (incoming vs outgoing) derived server-side.

import { z } from 'zod';
import { UsernameSchema } from './users';

export const FRIENDS_PATHS = {
  /** GET — friends + incoming + outgoing in one fetch. */
  list: '/friends',
  /** POST `{ username }` — send a request (auto-accepts a reverse-pending one). */
  requests: '/friends/requests',
  /** POST `{ action }` — addressee accepts/declines a pending request. */
  respond: '/friends/requests/:id/respond',
  /** DELETE — cancel a pending request (requester) or unfriend (either party). */
  remove: '/friends/:id',
} as const;

/** The public, non-sensitive view of another user. */
export const FriendProfileSchema = z.object({
  id: z.string().uuid(),
  username: z.string().nullable(),
  displayName: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  level: z.number().int(),
  xpTotal: z.number().int(),
});
export type FriendProfile = z.infer<typeof FriendProfileSchema>;

/** One relationship row from the caller's perspective: the friendship id (for
 *  accept/decline/cancel/remove) + the OTHER party. Used uniformly for friends
 *  and for pending requests — direction is conveyed by which list it's in. */
export const FriendEntrySchema = z.object({
  friendshipId: z.string().uuid(),
  user: FriendProfileSchema,
  createdAt: z.string(),
});
export type FriendEntry = z.infer<typeof FriendEntrySchema>;

export const FriendsResponseSchema = z.object({
  /** The caller's own handle — null until they claim one (drives a UI prompt). */
  username: z.string().nullable(),
  friends: z.array(FriendEntrySchema),
  /** Requests awaiting the caller's response. */
  incoming: z.array(FriendEntrySchema),
  /** Requests the caller sent, awaiting the other party. */
  outgoing: z.array(FriendEntrySchema),
});
export type FriendsResponse = z.infer<typeof FriendsResponseSchema>;

export const SendFriendRequestSchema = z.object({ username: UsernameSchema });
export type SendFriendRequest = z.infer<typeof SendFriendRequestSchema>;

export const FRIEND_REQUEST_ACTIONS = ['accept', 'decline'] as const;
export type FriendRequestAction = (typeof FRIEND_REQUEST_ACTIONS)[number];
export const RespondFriendRequestSchema = z.object({
  action: z.enum(FRIEND_REQUEST_ACTIONS),
});
export type RespondFriendRequest = z.infer<typeof RespondFriendRequestSchema>;

/** Result of sending a request: whether it created a pending request or
 *  immediately became a friendship (reverse-pending auto-accept). */
export const SendFriendRequestResponseSchema = z.object({
  friendshipId: z.string().uuid(),
  status: z.enum(['pending', 'accepted']),
  user: FriendProfileSchema,
});
export type SendFriendRequestResponse = z.infer<typeof SendFriendRequestResponseSchema>;
