// A dot on each country too small to see or tap on the map itself.

import { useMemo } from 'react';
import { Path, Skia } from '@shopify/react-native-skia';
import { useDerivedValue } from 'react-native-reanimated';
import { discFor } from '@/atlas/camera';
import type { CountryPaint } from '@/atlas/palette';
import { lonLatToUnit, project, viewTrig } from '@/atlas/projection';
import { SPECK_RADIUS, type World } from '@/atlas/world';
import type { GlobeCamera } from './use-globe-camera';

const DOT_SIZE = 4;
/** Dots would crowd the whole globe, so they appear on the way in. */
const FROM_ZOOM = 1.6;

export function GlobeDots({
  world,
  camera,
  width,
  height,
  paints,
  outline,
}: {
  world: World;
  camera: GlobeCamera;
  width: number;
  height: number;
  /** In World.ids order. */
  paints: readonly CountryPaint[];
  outline: string;
}) {
  // One path for each colour in use.
  const groups = useMemo(() => {
    const byColor = new Map<string, [number, number, number][]>();
    world.ids.forEach((code, i) => {
      const { center, radius } = world.countries.get(code)!;
      if (radius >= SPECK_RADIUS) return;
      const { fill } = paints[i]!;
      byColor.set(fill, [...(byColor.get(fill) ?? []), lonLatToUnit(...center)]);
    });
    return [...byColor];
  }, [world, paints]);

  return groups.map(([color, points]) => (
    <DotGroup
      key={color}
      points={points}
      color={color}
      outline={outline}
      camera={camera}
      width={width}
      height={height}
    />
  ));
}

function DotGroup({
  points,
  color,
  outline,
  camera,
  width,
  height,
}: {
  points: [number, number, number][];
  color: string;
  outline: string;
  camera: GlobeCamera;
  width: number;
  height: number;
}) {
  const { lon, lat, zoom } = camera;
  const path = useDerivedValue(() => {
    const dots = Skia.Path.Make();
    if (zoom.value < FROM_ZOOM) return dots;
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
