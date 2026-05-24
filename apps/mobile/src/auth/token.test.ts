import { describe, expect, it, vi } from 'vitest';
import { clearToken, readToken, writeToken } from './token';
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
      deleteItemAsync: vi.fn(async (k: string) => {
        data.delete(k);
      }),
    },
  };
}

describe('token storage', () => {
  it('readToken returns null when none stored', async () => {
    const { impl } = makeStubStore();
    expect(await readToken(impl)).toBeNull();
  });

  it('writeToken / readToken round-trip', async () => {
    const { impl } = makeStubStore();
    await writeToken('jwt.token.here', impl);
    expect(await readToken(impl)).toBe('jwt.token.here');
  });

  it('writeToken uses the SECURE_KEYS.authToken key', async () => {
    const { impl, store } = makeStubStore();
    await writeToken('t', impl);
    expect(store.get(SECURE_KEYS.authToken)).toBe('t');
  });

  it('clearToken removes the token', async () => {
    const { impl } = makeStubStore();
    await writeToken('t', impl);
    await clearToken(impl);
    expect(await readToken(impl)).toBeNull();
  });
});
