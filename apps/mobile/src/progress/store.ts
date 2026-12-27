// The player's progress, held in memory and written through to MMKV.

import {
  ProgressStateSchema,
  emptyProgress,
  type Outcome,
  type ProgressState,
} from '@wandolo/shared';
import { create } from 'zustand';
import { MMKV_KEYS } from '../storage/keys';
import { mmkv } from '../storage/mmkv';

export interface ProgressStore {
  progress: ProgressState;
  hydrate(): void;
  /** Save the state an engine call produced and hand back its response. */
  commit<T>(outcome: Outcome<T>): T;
  replace(progress: ProgressState): void;
}

function read(): ProgressState {
  const raw = mmkv().getString(MMKV_KEYS.progress);
  if (!raw) return emptyProgress();
  try {
    return ProgressStateSchema.parse(JSON.parse(raw));
  } catch {
    // Keep what we couldn't read; the next write would otherwise destroy it.
    mmkv().set(MMKV_KEYS.progressUnreadable, raw);
    return emptyProgress();
  }
}

export const useProgressStore = create<ProgressStore>((set) => ({
  progress: emptyProgress(),
  hydrate: () => set({ progress: read() }),
  commit: (outcome) => {
    mmkv().set(MMKV_KEYS.progress, JSON.stringify(outcome.state));
    set({ progress: outcome.state });
    return outcome.response;
  },
  replace: (progress) => {
    mmkv().set(MMKV_KEYS.progress, JSON.stringify(progress));
    set({ progress });
  },
}));

export const readProgress = (): ProgressState => useProgressStore.getState().progress;
