// Wandolo JWT lives in expo-secure-store. Per Q-03 — never in MMKV, never
// in plain AsyncStorage.

import * as SecureStore from 'expo-secure-store';
import { SECURE_KEYS } from '../storage/keys';

type SecureStoreLike = Pick<
  typeof SecureStore,
  'getItemAsync' | 'setItemAsync' | 'deleteItemAsync'
>;

export async function readToken(secureStore: SecureStoreLike = SecureStore): Promise<string | null> {
  return secureStore.getItemAsync(SECURE_KEYS.authToken);
}

export async function writeToken(
  token: string,
  secureStore: SecureStoreLike = SecureStore,
): Promise<void> {
  await secureStore.setItemAsync(SECURE_KEYS.authToken, token);
}

export async function clearToken(secureStore: SecureStoreLike = SecureStore): Promise<void> {
  await secureStore.deleteItemAsync(SECURE_KEYS.authToken);
}
