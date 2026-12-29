// A dot on each country too small to see or tap on the map itself. A marked
// country's dot always shows, so that the mark can be seen.

import { useMemo } from 'react';
import { Path, Skia } from '@shopify/react-native-skia';
import { useDerivedValue } from 'react-native-reanimated';
import { discFor } from '@/atlas/camera';
import type { CountryPaint } from '@/atlas/palette';
import { lonLatToUnit, project, viewTrig } from '@/atlas/projection';
import type { CountryMark } from '@/atlas/types';
import { SPECK_RADIUS, type World } from '@/atlas/world';
import type { GlobeCamera } from './use-globe-camera';

const DOT_SIZE = 4;
/** Dots would crowd the whole globe, so unmarked ones appear on the way in. */
const FROM_ZOOM = 1.6;

export function GlobeDots({
  world,
  camera,
  width,
  height,
  paints,
  marks,
  outline,
}: {
  world: World;
  camera: GlobeCamera;
  width: number;
  height: number;
  /** In World.ids order. */
  paints: readonly CountryPaint[];
  marks: Readonly<Record<string, CountryMark>>;
  outline: string;
}) {
  // One path for each colour in use, marked countries apart from the rest.
  const groups = useMemo(() => {
    const byStyle = new Map<string, DotStyle & { points: [number, number, number][] }>();
    world.ids.forEach((code, i) => {
      const { center, radius } = world.countries.get(code)!;
      if (radius >= SPECK_RADIUS) return;
      const { fill } = paints[i]!;
      const fromZoom = marks[code] ? 0 : FROM_ZOOM;
      const key = `${fill} ${fromZoom}`;
      const group = byStyle.get(key) ?? { color: fill, fromZoom, points: [] };
      group.points.push(lonLatToUnit(...center));
      byStyle.set(key, group);
    });
    return [...byStyle];
  }, [world, paints, marks]);

  return groups.map(([key, group]) => (
    <DotGroup
      key={key}
      {...group}
      outline={outline}
      camera={camera}
      width={width}
      height={height}
    />
  ));
}

interface DotStyle {
  color: string;
  /** The zoom from which the dots are drawn. */
  fromZoom: number;
}

function DotGroup({
  points,
  color,
  fromZoom,
  outline,
  camera,
  width,
  height,
}: DotStyle & {
  points: [number, number, number][];
  outline: string;
  camera: GlobeCamera;
  width: number;
  height: number;
}) {
  const { lon, lat, zoom } = camera;
  const path = useDerivedValue(() => {
    const dots = Skia.Path.Make();
    if (zoom.value < fromZoom) return dots;
    const trig = viewTrig(lon.value, lat.value);
    const disc = discFor(width, height, zoom.value);
    for (let i = 0; i < points.length; i++) {
      const [x, y, z] = points[i]!;
      const at = project(x, y, z, trig, disc);
      if (at.depth > 0.1) dots.addCircle(at.x, at.y, DOT_SIZE);
    }
    return dots;
  });

  return (
    <>
      <Path path={path} color={color} />
      <Path path={path} color={outline} style="stroke" strokeWidth={1} />
    </>
  );
}
