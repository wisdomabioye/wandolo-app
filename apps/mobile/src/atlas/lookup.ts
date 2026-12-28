// The colour table the globe's shader reads: one column per country id, with
// rows for its fill, its rim and how strongly the rim shows. Changing a colour
// means rebuilding these few bytes, not redrawing the map.

import type { CountryPaint } from './palette';

export const LOOKUP_WIDTH = 256;
export const LOOKUP_ROWS = 3;

/** `#RRGGBB` as bytes. */
export const channels = (hex: string): [number, number, number] => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];

/** RGBA bytes. `paints[i]` belongs to id i + 1; id 0 is the sea. */
export function buildLookup(paints: readonly CountryPaint[]): Uint8Array {
  const bytes = new Uint8Array(LOOKUP_WIDTH * LOOKUP_ROWS * 4);
  const put = (column: number, row: number, [r, g, b]: [number, number, number]) =>
    bytes.set([r, g, b, 255], (row * LOOKUP_WIDTH + column) * 4);
  paints.forEach((paint, i) => {
    put(i + 1, 0, channels(paint.fill));
    put(i + 1, 1, channels(paint.rim));
    put(i + 1, 2, [Math.round(paint.rimStrength * 255), 0, 0]);
  });
  return bytes;
}
