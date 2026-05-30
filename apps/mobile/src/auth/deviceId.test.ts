import { beforeEach, describe, expect, it, vi } from 'vitest';

// expo-crypto is mocked globally in vitest.setup.ts (Node's webcrypto).

import { getOrCreateDeviceId } from './deviceId';
import { SECURE_KEYS } from '../storage/keys';

function makeStubStore() {
  const data = new Map<string, string>();
  return {
    store: data,
    impl: {
      getItemAsync: vi.fn(async (k: string) => data.get(k) ?? null),
      setItemAsync: vi.fn(async (k: string, v: string) => {
        data.set(k, v);
      }),
    },
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('getOrCreateDeviceId', () => {
  it('generates a UUIDv4 + persists on first call', async () => {
    const { impl, store } = makeStubStore();
    const id = await getOrCreateDeviceId(impl);
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(store.get(SECURE_KEYS.anonymousDeviceId)).toBe(id);
    expect(impl.setItemAsync).toHaveBeenCalledTimes(1);
  });

  it('returns the existing id on subsequent calls', async () => {
    const { impl, store } = makeStubStore();
    store.set(SECURE_KEYS.anonymousDeviceId, 'existing-id-fixture');
    expect(await getOrCreateDeviceId(impl)).toBe('existing-id-fixture');
    expect(impl.setItemAsync).not.toHaveBeenCalled();
  });

  it('the same instance returns the same id across calls', async () => {
    const { impl } = makeStubStore();
    const a = await getOrCreateDeviceId(impl);
    const b = await getOrCreateDeviceId(impl);
    expect(a).toBe(b);
  });
});
