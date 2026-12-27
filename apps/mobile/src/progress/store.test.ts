import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = new Map<string, string>();
vi.mock('../storage/mmkv', () => ({
  mmkv: () => ({
    getString: (k: string) => store.get(k),
    set: (k: string, v: string) => void store.set(k, v),
  }),
}));

import { emptyProgress } from '@wandolo/shared';
import { MMKV_KEYS } from '../storage/keys';
import { useProgressStore } from './store';

beforeEach(() => {
  store.clear();
  useProgressStore.setState({ progress: emptyProgress() });
});

describe('progress store', () => {
  it('persists a committed outcome and restores it', () => {
    const state = { ...emptyProgress(), xpTotal: 10 };
    expect(useProgressStore.getState().commit({ state, response: 'r' })).toBe('r');
    useProgressStore.setState({ progress: emptyProgress() });
    useProgressStore.getState().hydrate();
    expect(useProgressStore.getState().progress.xpTotal).toBe(10);
  });

  it('keeps unreadable data aside instead of losing it', () => {
    store.set(MMKV_KEYS.progress, '{broken');
    useProgressStore.getState().hydrate();
    expect(useProgressStore.getState().progress).toEqual(emptyProgress());
    expect(store.get(MMKV_KEYS.progressUnreadable)).toBe('{broken');
  });
});
