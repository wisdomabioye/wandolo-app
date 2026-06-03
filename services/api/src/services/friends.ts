// Friends / social domain service (Phase V).
//
// Relationships live as ONE canonical-pair row (`user_a < user_b`); direction
// for a pending request is `requested_by`. All reads/writes go through here so
// the route handlers stay thin. Concurrency on "send request" is handled by the
// UNIQUE(user_a,user_b) constraint (a racing duplicate fails with 23505, which
// we map to "request already exists") rather than a transaction.

import { and, eq, inArray, isNull, or } from 'drizzle-orm';
import type {
  FriendEntry,
  FriendProfile,
  FriendRequestAction,
  FriendsResponse,
  SendFriendRequestResponse,
} from '@wandolo/shared';
import { db } from '../db/client.js';
import { friendships, type Friendship } from '../db/schema/friendships.js';
import { users } from '../db/schema/users.js';
import { AppError } from '../plugins/errorHandler.js';

type Database = ReturnType<typeof db>;

/** Postgres unique-violation SQLSTATE — a racing duplicate friend request. */
const PG_UNIQUE_VIOLATION = '23505';

/** Public columns safe to expose for another user. */
const publicUserColumns = {
  id: users.id,
  username: users.username,
  displayName: users.displayName,
  avatarUrl: users.avatarUrl,
  level: users.level,
  xpTotal: users.xpTotal,
} as const;

/** Canonical pair ordering — guarantees `user_a < user_b` for the row. */
function orderPair(u1: string, u2: string): { userA: string; userB: string } {
  return u1 < u2 ? { userA: u1, userB: u2 } : { userA: u2, userB: u1 };
}

/** The member of a friendship that ISN'T the caller. */
function otherMember(f: Pick<Friendship, 'userA' | 'userB'>, me: string): string {
  return f.userA === me ? f.userB : f.userA;
}

function isUniqueViolation(err: unknown): boolean {
  return (err as { cause?: { code?: string } } | null)?.cause?.code === PG_UNIQUE_VIOLATION;
}

/** Fetch the public profiles for a set of (non-deleted) user ids, keyed by id. */
async function profilesByIds(
  database: Database,
  ids: readonly string[],
): Promise<Map<string, FriendProfile>> {
  if (ids.length === 0) return new Map();
  const rows = await database
    .select(publicUserColumns)
    .from(users)
    .where(and(inArray(users.id, [...ids]), isNull(users.deletedAt)));
  return new Map(rows.map((r) => [r.id, r]));
}

/** User ids of the caller's ACCEPTED friends (excludes pending requests).
 *  Used by the friends leaderboard scope (J-02). */
export async function acceptedFriendIds(database: Database, userId: string): Promise<string[]> {
  const rows = await database
    .select({ userA: friendships.userA, userB: friendships.userB })
    .from(friendships)
    .where(
      and(
        eq(friendships.status, 'accepted'),
        or(eq(friendships.userA, userId), eq(friendships.userB, userId)),
      ),
    );
  return rows.map((r) => otherMember(r, userId));
}

/** All of the caller's relationships + their own handle, partitioned for the UI. */
export async function getFriendsData(database: Database, userId: string): Promise<FriendsResponse> {
  const [me] = await database
    .select({ username: users.username })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  const rows = await database
    .select()
    .from(friendships)
    .where(or(eq(friendships.userA, userId), eq(friendships.userB, userId)));

  const profiles = await profilesByIds(
    database,
    rows.map((r) => otherMember(r, userId)),
  );

  const friends: FriendEntry[] = [];
  const incoming: FriendEntry[] = [];
  const outgoing: FriendEntry[] = [];

  for (const row of rows) {
    const profile = profiles.get(otherMember(row, userId));
    if (!profile) continue; // other party soft-deleted → hide the relationship
    const entry: FriendEntry = {
      friendshipId: row.id,
      user: profile,
      createdAt: row.createdAt.toISOString(),
    };
    if (row.status === 'accepted') friends.push(entry);
    else (row.requestedBy === userId ? outgoing : incoming).push(entry);
  }

  return { username: me?.username ?? null, friends, incoming, outgoing };
}

/** Send a friend request to `username`. Auto-accepts when the target already
 *  has a pending request to the caller (reverse-pending). */
export async function sendFriendRequest(
  database: Database,
  requesterId: string,
  username: string,
): Promise<SendFriendRequestResponse> {
  const [target] = await database
    .select(publicUserColumns)
    .from(users)
    .where(and(eq(users.username, username), isNull(users.deletedAt)))
    .limit(1);
  if (!target) throw new AppError('NOT_FOUND', `No user with the username "${username}".`);
  if (target.id === requesterId) throw new AppError('VALIDATION_ERROR', "You can't add yourself.");

  const { userA, userB } = orderPair(requesterId, target.id);
  const [existing] = await database
    .select()
    .from(friendships)
    .where(and(eq(friendships.userA, userA), eq(friendships.userB, userB)))
    .limit(1);

  if (existing) {
    if (existing.status === 'accepted') {
      throw new AppError('VALIDATION_ERROR', `You're already friends with ${username}.`);
    }
    if (existing.requestedBy === requesterId) {
      throw new AppError('VALIDATION_ERROR', `You've already sent ${username} a request.`);
    }
    // Reverse-pending: they already asked the caller → accept it.
    const [accepted] = await database
      .update(friendships)
      .set({ status: 'accepted', respondedAt: new Date() })
      .where(eq(friendships.id, existing.id))
      .returning();
    return { friendshipId: accepted!.id, status: 'accepted', user: target };
  }

  try {
    const [created] = await database
      .insert(friendships)
      .values({ userA, userB, requestedBy: requesterId, status: 'pending' })
      .returning();
    return { friendshipId: created!.id, status: 'pending', user: target };
  } catch (err) {
    if (isUniqueViolation(err)) {
      throw new AppError('VALIDATION_ERROR', `A request with ${username} already exists.`);
    }
    throw err;
  }
}

/** Load a friendship the caller is a member of, or throw NOT_FOUND (which also
 *  hides relationships the caller isn't part of). */
async function loadOwnFriendship(
  database: Database,
  userId: string,
  friendshipId: string,
): Promise<Friendship> {
  const [row] = await database
    .select()
    .from(friendships)
    .where(eq(friendships.id, friendshipId))
    .limit(1);
  if (!row || (row.userA !== userId && row.userB !== userId)) {
    throw new AppError('NOT_FOUND', 'Friend request not found.');
  }
  return row;
}

/** Addressee accepts or declines a pending request. */
export async function respondToRequest(
  database: Database,
  userId: string,
  friendshipId: string,
  action: FriendRequestAction,
): Promise<void> {
  const row = await loadOwnFriendship(database, userId, friendshipId);
  if (row.status !== 'pending') {
    throw new AppError('VALIDATION_ERROR', 'This request has already been handled.');
  }
  if (row.requestedBy === userId) {
    throw new AppError('FORBIDDEN', "You can't respond to a request you sent.");
  }
  if (action === 'accept') {
    await database
      .update(friendships)
      .set({ status: 'accepted', respondedAt: new Date() })
      .where(eq(friendships.id, friendshipId));
  } else {
    await database.delete(friendships).where(eq(friendships.id, friendshipId));
  }
}

/** Cancel a pending request (requester) or unfriend (either party) — both delete. */
export async function removeFriendship(
  database: Database,
  userId: string,
  friendshipId: string,
): Promise<void> {
  await loadOwnFriendship(database, userId, friendshipId);
  await database.delete(friendships).where(eq(friendships.id, friendshipId));
}
