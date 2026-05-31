// Pure derivation of the Profile screen's account state from the auth store.
// Extracted from profile.tsx so the affordance gating is unit-testable
// without pulling Unistyles / lucide into the test (the pure-resolver pattern
// used elsewhere, e.g. global-signin-prompt-resolve.ts).
//
// `none` is the TRANSIENT state during the sign-out → fresh-anonymous
// hand-off (token + cached user cleared, re-bootstrap in flight). It must
// NEVER render signed-in affordances (Sign out / Delete) or the "Signed in"
// label — that exact gap is what surfaced the stale "Signed in" + Sign out
// rows after a sign-out.

import type { User } from '@wandolo/shared';

export type AccountMode = 'signed-in' | 'anonymous' | 'none';

/** Map auth-store state to a single mode. A null user is never "signed in". */
export function resolveAccountMode(user: User | null, isAnonymous: boolean): AccountMode {
  if (!user) return 'none';
  return isAnonymous ? 'anonymous' : 'signed-in';
}

/** Subtitle under the "Profile" title. Never returns "Signed in" for an
 *  anonymous (or transient) user. */
export function resolveProfileSubtitle(user: User | null, isAnonymous: boolean): string {
  switch (resolveAccountMode(user, isAnonymous)) {
    case 'signed-in':
      return user?.displayName ?? user?.email ?? 'Signed in';
    case 'anonymous':
      return user?.displayName ?? 'Anonymous explorer';
    case 'none':
      return 'Anonymous explorer';
  }
}
