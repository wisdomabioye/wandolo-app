// Auth store — current Wandolo user + anonymous flag. Per Q-03: this store
// is NOT persisted to MMKV. The JWT lives in expo-secure-store; the user
// row is re-fetched from /auth/me on every cold start (F-16 will wire that).

import { create } from 'zustand';
import type { User } from '@wandolo/shared';

export interface AuthState {
  user: User | null;
  isAnonymous: boolean;
  // `null` = not yet hydrated; `'authenticated' | 'anonymous' | 'unauthenticated'` = resolved
  status: 'loading' | 'authenticated' | 'anonymous' | 'unauthenticated';
  setUser(user: User, isAnonymous: boolean): void;
  /** Flip to 'loading' WITHOUT clearing user — used by signOut() so AuthGate
   *  blocks the (now-stale) UI while a fresh anonymous session is fetched.
   *  Distinct from clear() (which resolves to 'unauthenticated'); keeping them
   *  separate is what avoids the AuthGate re-bootstrap loop on offline. */
  beginLoading(): void;
  clear(): void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAnonymous: false,
  status: 'loading',
  setUser: (user, isAnonymous) =>
    set({
      user,
      isAnonymous,
      status: isAnonymous ? 'anonymous' : 'authenticated',
    }),
  beginLoading: () => set({ status: 'loading' }),
  clear: () => set({ user: null, isAnonymous: false, status: 'unauthenticated' }),
}));
