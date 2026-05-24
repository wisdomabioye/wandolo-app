// Sign-out flow. Clears local auth state in three stores:
//   - Secure-store: JWT + cached anonymous device id
//   - MMKV: cached user + isAnonymous flag
//   - Zustand: auth store back to 'unauthenticated'
//   - Google: native sign-out (so next Google attempt opens a fresh sheet)
//
// Apple has no explicit native sign-out (the system manages identity).
// After sign-out, the next launch will run bootstrapSession which posts to
// /auth/anonymous and gets a fresh anonymous user.

import { useAuthStore } from '../stores/auth';
import { signOutFromGoogle } from './google';
import { clearToken } from './token';
import { clearCachedUser } from './userCache';

export async function signOut(): Promise<void> {
  await Promise.all([clearToken(), signOutFromGoogle()]);
  clearCachedUser();
  useAuthStore.getState().clear();
}
