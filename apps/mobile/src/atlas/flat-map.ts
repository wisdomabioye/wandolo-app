// The whole world as flat SVG paths, for pictures that show every country at once.

import { geoNaturalEarth1, geoPath } from 'd3-geo';
import type { CountryMark } from './types';
import type { World } from './world';

export const DOT_RADIUS = 3;
/** A country drawn smaller than its dot would be hard to see without one. */
const DOT_AREA = Math.PI * DOT_RADIUS ** 2;

export interface FlatShape {
  code: string;
  mark: CountryMark;
  path: string;
  /** Where to put a dot, for a country too small to be seen. */
  dot: [number, number] | null;
}

export interface FlatMap {
  height: number;
  /** All the land, as one path. */
  land: string;
  shapes: FlatShape[];
}

export function flatMap(
  world: World,
  marks: Readonly<Record<string, CountryMark>>,
  width: number,
): FlatMap {
  // Antarctica would take a fifth of the height and holds no country.
  const land = {
    type: 'FeatureCollection' as const,
    features: world.features.filter((f) => f.properties.continent !== 'Antarctica'),
  };
  const projection = geoNaturalEarth1().fitWidth(width, land);
  const draw = geoPath(projection).digits(1);
  const shapes = Object.entries(marks).flatMap(([code, mark]): FlatShape[] => {
    const country = world.countries.get(code);
    if (!country) return [];
    const features = land.features.filter((f) => f.properties.code === code);
    const drawn = { type: 'FeatureCollection' as const, features };
    const path = draw(drawn) ?? '';
    // Measured as drawn: scattered islands reach far and still cover little.
    const dot = draw.area(drawn) < DOT_AREA ? projection(country.center) : null;
    return [{ code, mark, path, dot }];
  });
  return { height: draw.bounds(land)[1][1], land: draw(land) ?? '', shapes };
}
