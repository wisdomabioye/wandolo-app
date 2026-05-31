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
  clear: () => set({ user: null, isAnonymous: false, status: 'unauthenticated' }),
}));
