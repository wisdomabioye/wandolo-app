// Behind the land: space, stars, the atmosphere glow and the ocean.

import { useMemo } from 'react';
import { Circle, Fill, Path, RadialGradient, Skia, vec } from '@shopify/react-native-skia';
import { useDerivedValue } from 'react-native-reanimated';
import { discFor } from '@/atlas/camera';
import type { AtlasPalette } from '@/atlas/palette';
import type { GlobeCamera } from './use-globe-camera';

const STAR_COUNT = 90;
const GLOW_REACH = 1.16;

/** A fixed scatter, so the sky doesn't change between visits. */
function starPath(width: number, height: number) {
  const path = Skia.Path.Make();
  const scatter = (n: number) => (Math.sin(n * 127.1) * 43758.5453) % 1;
  for (let i = 1; i <= STAR_COUNT; i++) {
    path.addCircle(
      Math.abs(scatter(i)) * width,
      Math.abs(scatter(i + STAR_COUNT)) * height,
      i % 9 === 0 ? 1.3 : 0.7,
    );
  }
  return path;
}

export function GlobeBackdrop({
  width,
  height,
  zoom,
  palette,
}: {
  width: number;
  height: number;
  zoom: GlobeCamera['zoom'];
  palette: AtlasPalette;
}) {
  const stars = useMemo(() => starPath(width, height), [width, height]);
  const { cx, cy } = discFor(width, height, 1);
  const r = useDerivedValue(() => discFor(width, height, zoom.value).r);
  const glowR = useDerivedValue(() => r.value * GLOW_REACH);
  const light = useDerivedValue(() => vec(cx - r.value * 0.35, cy - r.value * 0.4));
  const shade = useDerivedValue(() => r.value * 1.6);

  return (
    <>
      <Fill color={palette.space} />
      {palette.star ? <Path path={stars} color={palette.star} opacity={0.5} /> : null}
      <Circle cx={cx} cy={cy} r={glowR}>
        <RadialGradient
          c={vec(cx, cy)}
          r={glowR}
          colors={[`${palette.glow}AA`, `${palette.glow}88`, `${palette.glow}00`]}
          positions={[0, 1 / GLOW_REACH, 1]}
        />
      </Circle>
      <Circle cx={cx} cy={cy} r={r}>
        <RadialGradient c={light} r={shade} colors={palette.ocean} />
      </Circle>
    </>
  );
}
