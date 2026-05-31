import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Continent } from '@wandolo/shared';

// Synchronous in-memory MMKV stand-in. Mirrors the v4 API we use
// (`getString`, `set`, `remove`). The vitest.setup.ts mocks
// `react-native-mmkv` but `storage/mmkv.ts` ALSO requires expo-secure-store,
// which we don't need here — we mock the `mmkv()` accessor directly.
const store = new Map<string, string>();
vi.mock('../storage/mmkv', () => ({
  mmkv: () => ({
    getString: (k: string) => store.get(k),
    set: (k: string, v: string) => {
      store.set(k, v);
    },
    remove: (k: string) => {
      store.delete(k);
    },
  }),
}));

import { useRecentsStore, MAX_RECENT, type RecentCountry } from './recents';
import { MMKV_KEYS } from '../storage/keys';

function fakeCountry(i: number, overrides: Partial<RecentCountry> = {}): RecentCountry {
  return {
    id: `id-${i}`,
    code: `C${i}`,
    name: `Country ${i}`,
    continent: 'Africa' satisfies Continent,
    heroImageUrl: null,
    flagUrl: null,
    ...overrides,
  };
}

beforeEach(() => {
  store.clear();
  useRecentsStore.setState({ items: [] });
});

afterEach(() => {
  vi.clearAllMocks();
});

describe('useRecentsStore', () => {
  it('hydrate() reads an empty list when MMKV is empty', () => {
    useRecentsStore.getState().hydrate();
    expect(useRecentsStore.getState().items).toEqual([]);
  });

  it('hydrate() rehydrates a valid JSON array', () => {
    store.set(MMKV_KEYS.recentCountries, JSON.stringify([fakeCountry(1), fakeCountry(2)]));
    useRecentsStore.getState().hydrate();
    expect(useRecentsStore.getState().items).toHaveLength(2);
  });

  it('hydrate() ignores entries with unknown continents', () => {
    store.set(
      MMKV_KEYS.recentCountries,
      JSON.stringify([
        fakeCountry(1),
        { ...fakeCountry(2), continent: 'Atlantis' },
      ]),
    );
    useRecentsStore.getState().hydrate();
    expect(useRecentsStore.getState().items).toHaveLength(1);
    expect(useRecentsStore.getState().items[0]!.id).toBe('id-1');
  });

  it('hydrate() returns empty on malformed JSON', () => {
    store.set(MMKV_KEYS.recentCountries, '{ not json');
    useRecentsStore.getState().hydrate();
    expect(useRecentsStore.getState().items).toEqual([]);
  });

  it('add() inserts to the front and persists', () => {
    useRecentsStore.getState().add(fakeCountry(1));
    useRecentsStore.getState().add(fakeCountry(2));
    expect(useRecentsStore.getState().items.map((c) => c.id)).toEqual(['id-2', 'id-1']);
    const persisted = JSON.parse(store.get(MMKV_KEYS.recentCountries)!);
    expect(persisted.map((c: RecentCountry) => c.id)).toEqual(['id-2', 'id-1']);
  });

  it('add() dedupes by id — re-adding moves the entry to the front', () => {
    useRecentsStore.getState().add(fakeCountry(1));
    useRecentsStore.getState().add(fakeCountry(2));
    useRecentsStore.getState().add(fakeCountry(1, { name: 'Renamed' }));
    const items = useRecentsStore.getState().items;
    expect(items).toHaveLength(2);
    expect(items[0]!.id).toBe('id-1');
    expect(items[0]!.name).toBe('Renamed');
    expect(items[1]!.id).toBe('id-2');
  });

  it('add() truncates beyond MAX_RECENT, dropping the oldest', () => {
    for (let i = 0; i < MAX_RECENT + 3; i++) {
      useRecentsStore.getState().add(fakeCountry(i));
    }
    const items = useRecentsStore.getState().items;
    expect(items).toHaveLength(MAX_RECENT);
    // newest first → id-12 down to id-3
    expect(items[0]!.id).toBe(`id-${MAX_RECENT + 2}`);
    expect(items[items.length - 1]!.id).toBe('id-3');
  });

  it('clear() wipes store + MMKV', () => {
    useRecentsStore.getState().add(fakeCountry(1));
    useRecentsStore.getState().clear();
    expect(useRecentsStore.getState().items).toEqual([]);
    expect(store.get(MMKV_KEYS.recentCountries)).toBeUndefined();
  });
});
