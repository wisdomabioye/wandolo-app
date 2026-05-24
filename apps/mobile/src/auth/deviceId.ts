// Per ADR-0002: anonymous identity is a stable device-bound UUID.
// Generated once on first launch, stored in expo-secure-store, reused
// forever (or until the user wipes the app).

import * as SecureStore from 'expo-secure-store';
import { SECURE_KEYS } from '../storage/keys';

/** Generate a UUIDv4. `crypto.randomUUID()` is available in Hermes + JSC. */
function newUuid(): string {
  return globalThis.crypto.randomUUID();
}

/** Return the stored device id, generating + persisting it on first call. */
export async function getOrCreateDeviceId(
  secureStore: Pick<typeof SecureStore, 'getItemAsync' | 'setItemAsync'> = SecureStore,
): Promise<string> {
  const existing = await secureStore.getItemAsync(SECURE_KEYS.anonymousDeviceId);
  if (existing) return existing;
  const fresh = newUuid();
  await secureStore.setItemAsync(SECURE_KEYS.anonymousDeviceId, fresh);
  return fresh;
}
