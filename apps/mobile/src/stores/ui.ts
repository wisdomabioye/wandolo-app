// UI store — theme override + last-seen version + onboarding completion.
// Persisted to MMKV (encrypted), since these are non-sensitive UX state.

import { create } from 'zustand';
import { mmkv } from '../storage/mmkv';
import { MMKV_KEYS } from '../storage/keys';

export type ThemeMode = 'light' | 'dark' | 'system';

export interface UiState {
  themeMode: ThemeMode;
  onboardingComplete: boolean;
  lastSeenVersion: string | null;
  setThemeMode(mode: ThemeMode): void;
  setOnboardingComplete(complete: boolean): void;
  setLastSeenVersion(version: string): void;
  /** Re-read all persisted values from MMKV. Called on init + after MMKV is ready. */
  hydrate(): void;
}

const DEFAULTS = {
  themeMode: 'system' as ThemeMode,
  onboardingComplete: false,
  lastSeenVersion: null,
};

function readBool(key: string, fallback: boolean): boolean {
  const v = mmkv().getBoolean(key);
  return v === undefined ? fallback : v;
}

function readString<T extends string | null>(key: string, fallback: T): string | T {
  const v = mmkv().getString(key);
  return v === undefined ? fallback : v;
}

export const useUiStore = create<UiState>((set) => ({
  ...DEFAULTS,
  setThemeMode: (mode) => {
    mmkv().set(MMKV_KEYS.themeMode, mode);
    set({ themeMode: mode });
  },
  setOnboardingComplete: (complete) => {
    mmkv().set(MMKV_KEYS.onboardingComplete, complete);
    set({ onboardingComplete: complete });
  },
  setLastSeenVersion: (version) => {
    mmkv().set(MMKV_KEYS.lastSeenVersion, version);
    set({ lastSeenVersion: version });
  },
  hydrate: () => {
    set({
      themeMode: readString(MMKV_KEYS.themeMode, DEFAULTS.themeMode) as ThemeMode,
      onboardingComplete: readBool(MMKV_KEYS.onboardingComplete, DEFAULTS.onboardingComplete),
      lastSeenVersion:
        (readString(MMKV_KEYS.lastSeenVersion, DEFAULTS.lastSeenVersion) as string | null) || null,
    });
  },
}));
