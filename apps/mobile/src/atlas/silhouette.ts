// Two countries' outlines at one scale, centred on each other, to show how big
// they really are. A flat map would stretch whichever is nearer a pole.

import { geoAzimuthalEqualArea, geoCentroid, geoPath } from 'd3-geo';
import type { Position } from 'geojson';

const shapeOf = (polygons: Position[][][]) => ({
  type: 'MultiPolygon' as const,
  coordinates: polygons,
});

/** An equal-area view straight down on the middle of a shape, at scale 1. */
function above(polygons: Position[][][]) {
  const [lon, lat] = geoCentroid(shapeOf(polygons));
  return geoAzimuthalEqualArea().rotate([-lon, -lat]).scale(1).translate([0, 0]);
}

/** How far the shape reaches from the middle of its view, across and down. */
function extent(polygons: Position[][][]): [number, number] {
  const [[x0, y0], [x1, y1]] = geoPath(above(polygons)).bounds(shapeOf(polygons));
  return [Math.max(-x0, x1), Math.max(-y0, y1)];
}

/** An outline narrower and shorter than this many points can hardly be seen. */
const SPECK_POINTS = 6;

export interface Outline {
  /** An SVG path. */
  path: string;
  /** Too small at this scale to be seen: mark where it is instead. */
  speck: boolean;
}

/** Both outlines, centred in `width` by `height` and sharing one scale. */
export function silhouettes(
  shapes: readonly [Position[][][], Position[][][]],
  width: number,
  height: number,
): [Outline, Outline] {
  const reaches = shapes.map(extent);
  const scale = Math.min(
    width / 2 / Math.max(...reaches.map(([x]) => x)),
    height / 2 / Math.max(...reaches.map(([, y]) => y)),
  );
  const draw = (i: 0 | 1): Outline => {
    const projection = above(shapes[i])
      .scale(scale)
      .translate([width / 2, height / 2]);
    return {
      path: geoPath(projection)(shapeOf(shapes[i])) ?? '',
      speck: 2 * Math.max(...reaches[i]!) * scale < SPECK_POINTS,
    };
  };
  return [draw(0), draw(1)];
}
