// Cached user row + isAnonymous flag. MMKV-backed (encrypted), non-sensitive.
// Re-validated against /auth/me on every cold start (F-16).

import type { User } from '@wandolo/shared';
import { mmkv } from '../storage/mmkv';
import { MMKV_KEYS } from '../storage/keys';

export interface CachedUser {
  user: User;
  isAnonymous: boolean;
}

export function readCachedUser(): CachedUser | null {
  const userJson = mmkv().getString(MMKV_KEYS.authUser);
  if (!userJson) return null;
  const isAnonymous = mmkv().getBoolean(MMKV_KEYS.authIsAnonymous) ?? false;
  try {
    const user = JSON.parse(userJson) as User;
    return { user, isAnonymous };
  } catch {
    // Corrupt cache — caller will fall through to a fresh fetch.
    return null;
  }
}

export function writeCachedUser(user: User, isAnonymous: boolean): void {
  mmkv().set(MMKV_KEYS.authUser, JSON.stringify(user));
  mmkv().set(MMKV_KEYS.authIsAnonymous, isAnonymous);
}

export function clearCachedUser(): void {
  mmkv().remove(MMKV_KEYS.authUser);
  mmkv().remove(MMKV_KEYS.authIsAnonymous);
}
