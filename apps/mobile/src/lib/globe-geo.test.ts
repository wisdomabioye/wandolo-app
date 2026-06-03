// Unit tests for the flat-map geometry helpers (Equal Earth projection + the
// tap→country hit-test). The interactive globe's projection is tested separately
// in globe-projection.test.ts. Uses a tiny hand-built feature so no world asset
// is needed to verify the logic.

import { describe, expect, it } from 'vitest';
import type { CountryFeature } from './globe-geo';
import { countryAtPoint, createFlatProjection } from './globe-geo';

// A square covering the equator/prime-meridian region (lng 0..10, lat 0..10).
// Wound CLOCKWISE — d3-geo's spherical convention (exterior = small side), which
// is the OPPOSITE of GeoJSON RFC 7946. scripts/build-geo.mjs rewinds the real
// Natural Earth asset to match, so this fixture mirrors valid loaded input.
const SQUARE: CountryFeature = {
  type: 'Feature',
  properties: { code: 'XX' },
  geometry: {
    type: 'Polygon',
    coordinates: [
      [
        [0, 0],
        [0, 10],
        [10, 10],
        [10, 0],
        [0, 0],
      ],
    ],
  },
};

describe('flat map hit-test', () => {
  const projection = createFlatProjection(400, 300, [SQUARE]);

  it('fits the feature inside the box and round-trips a tap back to it', () => {
    const screen = projection([5, 5]); // centre of the square
    expect(screen).not.toBeNull();
    const [x, y] = screen!;
    expect(x).toBeGreaterThanOrEqual(0);
    expect(x).toBeLessThanOrEqual(400);
    expect(y).toBeGreaterThanOrEqual(0);
    expect(y).toBeLessThanOrEqual(300);
    expect(countryAtPoint(projection, [SQUARE], screen!)?.properties.code).toBe('XX');
  });

  it('returns null for a tap clearly outside the fitted feature', () => {
    expect(countryAtPoint(projection, [SQUARE], [399, 1])).toBeNull();
  });
});
