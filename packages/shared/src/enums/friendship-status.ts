// Friendship status (Phase V social). A relationship is `pending` until the
// addressee accepts it (`accepted`). Decline / cancel / remove all DELETE the
// row, so there is no `declined`/`removed` terminal state to store.
export const FRIENDSHIP_STATUSES = ['pending', 'accepted'] as const;

export type FriendshipStatus = (typeof FRIENDSHIP_STATUSES)[number];
