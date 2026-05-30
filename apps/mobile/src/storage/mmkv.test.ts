// Unit tests for the MMKV singleton + encryption-key bootstrap.
// Mocks `react-native-mmkv` + `expo-secure-store` so vitest can run in Node.

import { beforeEach, describe, expect, it, vi } from 'vitest';

// MMKV stub: the singleton holds it but the test asserts on construction
// args, so we capture them via a spy.
const mmkvCtor = vi.fn();
vi.mock('react-native-mmkv', () => ({
  createMMKV: (config: unknown) => {
    mmkvCtor(config);
    return { id: (config as { id: string }).id, set: vi.fn(), getString: vi.fn() };
  },
}));

// SecureStore stub — in-memory backing.
const secureStorage = new Map<string, string>();
vi.mock('expo-secure-store', () => ({
  getItemAsync: vi.fn(async (k: string) => secureStorage.get(k) ?? null),
  setItemAsync: vi.fn(async (k: string, v: string) => {
    secureStorage.set(k, v);
  }),
}));

// expo-crypto is mocked globally in vitest.setup.ts.

import { SECURE_KEYS, MMKV_INSTANCE_ID } from './keys';
import {
  _resetMmkv,
  getOrCreateEncryptionKey,
  initMmkv,
  mmkv,
} from './mmkv';

beforeEach(() => {
  _resetMmkv();
  secureStorage.clear();
  mmkvCtor.mockClear();
});

describe('getOrCreateEncryptionKey', () => {
  it('generates a fresh key on first call and persists it', async () => {
    const key = await getOrCreateEncryptionKey();
    expect(typeof key).toBe('string');
    expect(key).toMatch(/^[0-9a-f]{64}$/); // 32 bytes → 64 hex chars
    expect(secureStorage.get(SECURE_KEYS.mmkvEncryption)).toBe(key);
  });

  it('returns the existing key on subsequent calls (does not regenerate)', async () => {
    const a = await getOrCreateEncryptionKey();
    const b = await getOrCreateEncryptionKey();
    expect(a).toBe(b);
  });
});

describe('initMmkv', () => {
  it('constructs the MMKV with the encryption key and configured instance id', async () => {
    await initMmkv();
    expect(mmkvCtor).toHaveBeenCalledTimes(1);
    const [config] = mmkvCtor.mock.calls[0]!;
    expect(config).toMatchObject({
      id: MMKV_INSTANCE_ID,
      encryptionKey: secureStorage.get(SECURE_KEYS.mmkvEncryption),
    });
  });

  it('returns the same instance on repeat calls (singleton)', async () => {
    const a = await initMmkv();
    const b = await initMmkv();
    expect(a).toBe(b);
    expect(mmkvCtor).toHaveBeenCalledTimes(1); // not re-constructed
  });
});

describe('mmkv()', () => {
  it('throws when called before initMmkv', () => {
    expect(() => mmkv()).toThrow(/not initialized/);
  });

  it('returns the constructed instance after init', async () => {
    const instance = await initMmkv();
    expect(mmkv()).toBe(instance);
  });
});
