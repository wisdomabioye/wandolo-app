// UI store tests. The store reads/writes via mmkv() — we mock the MMKV
// module to back it with an in-memory map.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const storage = new Map<string, string | boolean>();
vi.mock('../storage/mmkv', () => ({
  mmkv: () => ({
    getString: (k: string) => {
      const v = storage.get(k);
      return typeof v === 'string' ? v : undefined;
    },
    getBoolean: (k: string) => {
      const v = storage.get(k);
      return typeof v === 'boolean' ? v : undefined;
    },
    set: (k: string, v: string | boolean) => {
      storage.set(k, v);
    },
  }),
}));

import { MMKV_KEYS } from '../storage/keys';
import { useUiStore } from './ui';

beforeEach(() => {
  storage.clear();
});

afterEach(() => {
  useUiStore.setState({
    themeMode: 'system',
    onboardingComplete: false,
    lastSeenVersion: null,
  });
});

describe('useUiStore defaults', () => {
  it('themeMode = "system" before hydrate', () => {
    expect(useUiStore.getState().themeMode).toBe('system');
  });

  it('onboardingComplete = false before hydrate', () => {
    expect(useUiStore.getState().onboardingComplete).toBe(false);
  });

  it('lastSeenVersion = null before hydrate', () => {
    expect(useUiStore.getState().lastSeenVersion).toBeNull();
  });
});

describe('useUiStore setters persist to MMKV', () => {
  it('setThemeMode writes "dark" + updates store', () => {
    useUiStore.getState().setThemeMode('dark');
    expect(useUiStore.getState().themeMode).toBe('dark');
    expect(storage.get(MMKV_KEYS.themeMode)).toBe('dark');
  });

  it('setOnboardingComplete(true)', () => {
    useUiStore.getState().setOnboardingComplete(true);
    expect(useUiStore.getState().onboardingComplete).toBe(true);
    expect(storage.get(MMKV_KEYS.onboardingComplete)).toBe(true);
  });

  it('setLastSeenVersion writes string', () => {
    useUiStore.getState().setLastSeenVersion('1.2.3');
    expect(useUiStore.getState().lastSeenVersion).toBe('1.2.3');
    expect(storage.get(MMKV_KEYS.lastSeenVersion)).toBe('1.2.3');
  });
});

describe('useUiStore.hydrate', () => {
  it('reads existing values from MMKV', () => {
    storage.set(MMKV_KEYS.themeMode, 'dark');
    storage.set(MMKV_KEYS.onboardingComplete, true);
    storage.set(MMKV_KEYS.lastSeenVersion, '1.0.0');
    useUiStore.getState().hydrate();
    const s = useUiStore.getState();
    expect(s.themeMode).toBe('dark');
    expect(s.onboardingComplete).toBe(true);
    expect(s.lastSeenVersion).toBe('1.0.0');
  });

  it('falls back to defaults when MMKV is empty', () => {
    useUiStore.getState().hydrate();
    const s = useUiStore.getState();
    expect(s.themeMode).toBe('system');
    expect(s.onboardingComplete).toBe(false);
    expect(s.lastSeenVersion).toBeNull();
  });
});
