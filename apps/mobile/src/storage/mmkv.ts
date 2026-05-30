// MMKV singleton, encrypted with a key persisted in expo-secure-store.
// Per D-01 spec + Q-03 (tokens NEVER live in MMKV; the encryption key
// itself does, since SecureStore is the only place the OS-backed keychain
// is exposed).
//
// First-launch bootstrap: generate 32 random bytes → base64 → store in
// SecureStore. Subsequent launches read the existing key. MMKV instance is
// constructed once and re-used.

import { createMMKV, type MMKV } from 'react-native-mmkv';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import { MMKV_INSTANCE_ID, SECURE_KEYS } from './keys';

/** Generate 32 random bytes (256-bit) → hex. Used as MMKV's encryption key.
 *  Uses `expo-crypto` because React Native / Hermes does NOT ship Web Crypto
 *  (no `globalThis.crypto.getRandomValues`). Hex encoding avoids `btoa`,
 *  which is also unreliable on older Hermes builds. */
async function generateEncryptionKey(): Promise<string> {
  const bytes = await Crypto.getRandomBytesAsync(32);
  let hex = '';
  for (const b of bytes) hex += b.toString(16).padStart(2, '0');
  return hex;
}

/** Read the MMKV encryption key from SecureStore, creating it on first launch. */
export async function getOrCreateEncryptionKey(
  secureStore: Pick<typeof SecureStore, 'getItemAsync' | 'setItemAsync'> = SecureStore,
): Promise<string> {
  const existing = await secureStore.getItemAsync(SECURE_KEYS.mmkvEncryption);
  if (existing) return existing;
  const fresh = await generateEncryptionKey();
  await secureStore.setItemAsync(SECURE_KEYS.mmkvEncryption, fresh);
  return fresh;
}

let instance: MMKV | null = null;

/**
 * Get the MMKV singleton. MUST be called after `initMmkv()` has resolved
 * (typically in `_layout.tsx`'s splash phase). Throws if called before init.
 */
export function mmkv(): MMKV {
  if (!instance) {
    throw new Error('MMKV not initialized. Call initMmkv() before mmkv().');
  }
  return instance;
}

/**
 * Initialize the MMKV singleton with an encryption key from SecureStore.
 * Safe to call multiple times — first call constructs, subsequent calls
 * return the existing instance.
 */
export async function initMmkv(
  secureStore: Pick<typeof SecureStore, 'getItemAsync' | 'setItemAsync'> = SecureStore,
): Promise<MMKV> {
  if (instance) return instance;
  const encryptionKey = await getOrCreateEncryptionKey(secureStore);
  instance = createMMKV({ id: MMKV_INSTANCE_ID, encryptionKey });
  return instance;
}

/** Test-only — drop the singleton so the next `initMmkv()` re-runs. */
export function _resetMmkv(): void {
  instance = null;
}
