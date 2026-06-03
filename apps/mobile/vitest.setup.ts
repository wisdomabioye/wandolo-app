// Global mocks for vitest. React Native + Expo modules ship Flow-typed
// source code that rolldown can't parse; we substitute stub modules.
// Tests that need to assert specific behavior pass their own stubs via
// dependency injection (most auth modules accept a `secureStore` arg).

import { vi } from 'vitest';

vi.mock('expo-secure-store', () => ({
  getItemAsync: vi.fn(async () => null),
  setItemAsync: vi.fn(async () => undefined),
  deleteItemAsync: vi.fn(async () => undefined),
}));

// expo-crypto transitively imports expo-modules-core (references RN's
// `__DEV__` global, undefined in node). Node's webcrypto satisfies the
// surface we need (`getRandomBytesAsync` + `randomUUID`).
vi.mock('expo-crypto', () => ({
  getRandomBytesAsync: vi.fn(async (n: number) => {
    const buf = new Uint8Array(n);
    globalThis.crypto.getRandomValues(buf);
    return buf;
  }),
  randomUUID: vi.fn(() => globalThis.crypto.randomUUID()),
}));

vi.mock('react-native-mmkv', () => ({
  createMMKV: vi.fn(() => ({
    set: vi.fn(),
    getString: vi.fn(),
    getBoolean: vi.fn(),
    getNumber: vi.fn(),
    remove: vi.fn(),
    contains: vi.fn(() => false),
    getAllKeys: vi.fn(() => []),
  })),
}));

vi.mock('react-native', () => ({
  View: 'View',
  useColorScheme: () => 'light',
}));

vi.mock('expo-notifications', () => ({
  getPermissionsAsync: vi.fn(async () => ({ status: 'undetermined', canAskAgain: true, granted: false })),
  requestPermissionsAsync: vi.fn(async () => ({ status: 'granted', canAskAgain: true, granted: true })),
  getExpoPushTokenAsync: vi.fn(async () => ({ data: 'ExponentPushToken[test]' })),
}));

// Not a physical device under test → push-token helpers short-circuit to null.
vi.mock('expo-device', () => ({ isDevice: false }));
vi.mock('expo-constants', () => ({ default: { expoConfig: { extra: {} } } }));

vi.mock('expo-location', () => ({
  getForegroundPermissionsAsync: vi.fn(async () => ({ status: 'undetermined', canAskAgain: true })),
  requestForegroundPermissionsAsync: vi.fn(async () => ({ status: 'granted', canAskAgain: true })),
}));

vi.mock('expo-tracking-transparency', () => ({
  getTrackingPermissionsAsync: vi.fn(async () => ({ status: 'undetermined' })),
  requestTrackingPermissionsAsync: vi.fn(async () => ({ status: 'granted' })),
}));

vi.mock('expo-apple-authentication', () => ({
  isAvailableAsync: vi.fn(async () => true),
  signInAsync: vi.fn(async () => ({
    identityToken: 'mock-apple-id-token',
    fullName: { givenName: 'Alice', familyName: 'Cooper' },
  })),
  AppleAuthenticationScope: {
    FULL_NAME: 0,
    EMAIL: 1,
  },
}));

vi.mock('@react-native-google-signin/google-signin', () => {
  const statusCodes = {
    SIGN_IN_CANCELLED: 'SIGN_IN_CANCELLED',
    IN_PROGRESS: 'IN_PROGRESS',
    PLAY_SERVICES_NOT_AVAILABLE: 'PLAY_SERVICES_NOT_AVAILABLE',
    SIGN_IN_REQUIRED: 'SIGN_IN_REQUIRED',
  };
  return {
    GoogleSignin: {
      configure: vi.fn(),
      hasPlayServices: vi.fn(async () => true),
      signIn: vi.fn(async () => ({ type: 'success', data: { idToken: 'mock-google-id-token' } })),
      signOut: vi.fn(async () => undefined),
    },
    statusCodes,
    isErrorWithCode: (e: unknown): e is { code: string; message: string } =>
      typeof e === 'object' && e !== null && 'code' in e,
    isSuccessResponse: (
      r: unknown,
    ): r is { type: 'success'; data: { idToken: string | null } } =>
      typeof r === 'object' && r !== null && 'type' in r && (r as { type: string }).type === 'success',
  };
});
