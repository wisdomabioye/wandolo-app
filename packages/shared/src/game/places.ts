// The player's own map: countries they have been to and ones they want to see.
// A country is one or the other, never both.

import type { Outcome } from './engine';
import type { PlaceStatus, ProgressState } from './state';

/** Puts a country on the map as `status`, or takes it off with `null`. */
export function setPlace(
  state: ProgressState,
  code: string,
  status: PlaceStatus | null,
  now: Date,
): Outcome<PlaceStatus | null> {
  const places = { ...state.places };
  if (status === null) delete places[code];
  else {
    const marked = places[code]?.marked ?? {};
    places[code] = {
      status,
      marked: { ...marked, [status]: marked[status] ?? now.toISOString() },
    };
  }
  return { state: { ...state, places }, response: status };
}

/** The countries marked `status`, the latest first. */
export function placeCodes(state: ProgressState, status: PlaceStatus): string[] {
  return Object.entries(state.places)
    .filter(([, place]) => place.status === status)
    .sort(([, a], [, b]) => (b.marked[status] ?? '').localeCompare(a.marked[status] ?? ''))
    .map(([code]) => code);
}
