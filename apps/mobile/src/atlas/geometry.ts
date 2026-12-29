// Measurements of map features.

import { geoArea, geoCentroid, geoDistance } from 'd3-geo';
import type { Position } from 'geojson';
import { DEG } from './projection';
import type { AtlasFeature } from './types';

export function polygonsOf(feature: AtlasFeature): Position[][][] {
  const g = feature.geometry;
  if (g.type === 'Polygon') return [g.coordinates];
  return g.type === 'MultiPolygon' ? g.coordinates : [];
}

const EARTH_RADIUS_KM = 6371;

export const distanceKm = (from: [number, number], to: [number, number]): number =>
  geoDistance(from, to) * EARTH_RADIUS_KM;

/** A polygon's middle and how far its outline reaches from it, in radians. */
function circleOf(coordinates: Position[][]): { center: [number, number]; radius: number } {
  const center = geoCentroid({ type: 'Polygon', coordinates });
  const radius = Math.max(...coordinates[0]!.map(([lon, lat]) => geoDistance(center, [lon!, lat!])));
  return { center, radius };
}

/** The widest water, about 2,000 km, between parts of one country drawn together. */
const WIDEST_GAP = 18 * DEG;

/** A country's polygons to draw as one outline: its largest landmass and all
 *  land reached from it in short hops. That keeps chains of islands whole, and
 *  Alaska, but leaves out a province an ocean away. */
export function nearMainland(features: readonly AtlasFeature[]): Position[][][] {
  const polygons = features.flatMap(polygonsOf);
  const circles = polygons.map(circleOf);
  const sizes = polygons.map((coordinates) => geoArea({ type: 'Polygon', coordinates }));
  const main = sizes.indexOf(Math.max(...sizes));
  const reached = new Set([main]);
  // A set visits what is added to it while it is being walked.
  for (const from of reached) {
    const a = circles[from]!;
    circles.forEach((b, i) => {
      if (geoDistance(a.center, b.center) - a.radius - b.radius <= WIDEST_GAP) reached.add(i);
    });
  }
  return polygons.filter((_, i) => reached.has(i));
}

/** A circle holding all of a feature's land: a quick way to rule it out. */
export function boundsOf(feature: AtlasFeature): { center: [number, number]; reach: number } {
  const center = geoCentroid(feature);
  let reach = 0;
  for (const polygon of polygonsOf(feature)) {
    for (const [lon, lat] of polygon[0]!) {
      reach = Math.max(reach, geoDistance(center, [lon!, lat!]));
    }
  }
  return { center, reach };
}

/** The middle and angular size of a country's largest landmass, which is where
 *  a map should look (France, not the average of France and French Guiana). */
export function mainland(feature: AtlasFeature): { center: [number, number]; radius: number } {
  let best = { area: -1, center: [0, 0] as [number, number], radius: 0 };
  for (const coordinates of polygonsOf(feature)) {
    const polygon = { type: 'Polygon' as const, coordinates };
    const area = geoArea(polygon);
    if (area <= best.area) continue;
    const { center, radius } = circleOf(coordinates);
    best = { area, center, radius: radius / DEG };
  }
  return { center: best.center, radius: best.radius };
}
