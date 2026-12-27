// Global mocks for vitest. React Native + Expo modules ship Flow-typed
// source code that rolldown can't parse; we substitute stub modules.
// Tests that need to assert specific behavior pass their own stubs via
// dependency injection (e.g. the storage modules accept a `secureStore` arg).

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
  getPermissionsAsync: vi.fn(async () => ({ granted: false, canAskAgain: true })),
  requestPermissionsAsync: vi.fn(async () => ({ granted: true, canAskAgain: true })),
  cancelAllScheduledNotificationsAsync: vi.fn(async () => undefined),
  scheduleNotificationAsync: vi.fn(async () => 'id'),
  SchedulableTriggerInputTypes: { DATE: 'date' },
}));
