// Where one country stands on the player's own map.

import { setPlace, type PlaceStatus } from '@wandolo/shared';
import { readProgress, useProgressStore } from '@/progress/store';
import { hapticSelect } from './haptics';

export function usePlace(code: string) {
  const status = useProgressStore((s) => s.progress.places[code]?.status ?? null);
  /** Marks the country, or clears the mark it already has. */
  const toggle = (next: PlaceStatus) => {
    hapticSelect();
    useProgressStore
      .getState()
      .commit(setPlace(readProgress(), code, status === next ? null : next, new Date()));
  };
  return { status, toggle };
}
