// UI store — onboarding completion + last-seen version. Persisted to MMKV
// (non-sensitive UX state).
//
// Theme: there is no user override. Unistyles is configured with
// `adaptiveThemes: true` (apps/mobile/theme/index.ts), so the theme
// follows the OS color scheme automatically. React Navigation chrome is
// driven by `useColorScheme()` in `_layout.tsx`.

import { create } from 'zustand';
import { mmkv } from '../storage/mmkv';
import { MMKV_KEYS } from '../storage/keys';

export interface UiState {
  onboardingComplete: boolean;
  lastSeenVersion: string | null;
  setOnboardingComplete(complete: boolean): void;
  setLastSeenVersion(version: string): void;
  /** Re-read all persisted values from MMKV. Called on init + after MMKV is ready. */
  hydrate(): void;
}

const DEFAULTS = {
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
      onboardingComplete: readBool(MMKV_KEYS.onboardingComplete, DEFAULTS.onboardingComplete),
      lastSeenVersion:
        (readString(MMKV_KEYS.lastSeenVersion, DEFAULTS.lastSeenVersion) as string | null) || null,
    });
  },
}));
