// The countries. Moving the camera only changes the shader's numbers, and
// repainting only swaps the small colour table.

import { useMemo } from 'react';
import {
  AlphaType,
  ColorType,
  Fill,
  FilterMode,
  ImageShader,
  MipmapMode,
  Shader,
  Skia,
} from '@shopify/react-native-skia';
import { useDerivedValue } from 'react-native-reanimated';
import { discFor } from '@/atlas/camera';
import { LOOKUP_ROWS, LOOKUP_WIDTH, buildLookup, channels } from '@/atlas/lookup';
import type { AtlasPalette, CountryPaint } from '@/atlas/palette';
import { viewTrig } from '@/atlas/projection';
import type { World } from '@/atlas/world';
import { ID_MAP_HEIGHT, ID_MAP_WIDTH, loadIdMap } from './id-map';
import { globeShader } from './globe-shader';
import type { GlobeCamera } from './use-globe-camera';

/** Ids and table entries must be read exactly, never blended. */
const EXACT = { filter: FilterMode.Nearest, mipmap: MipmapMode.None };

function lookupImage(paints: readonly CountryPaint[]) {
  return Skia.Image.MakeImage(
    {
      width: LOOKUP_WIDTH,
      height: LOOKUP_ROWS,
      colorType: ColorType.RGBA_8888,
      alphaType: AlphaType.Unpremul,
    },
    Skia.Data.fromBytes(buildLookup(paints)),
    LOOKUP_WIDTH * 4,
  );
}

export function GlobeLand({
  world,
  camera,
  width,
  height,
  paints,
  palette,
}: {
  world: World;
  camera: GlobeCamera;
  width: number;
  height: number;
  /** In World.ids order. */
  paints: readonly CountryPaint[];
  palette: AtlasPalette;
}) {
  const ids = loadIdMap(world);
  const lookup = useMemo(() => lookupImage(paints), [paints]);

  const { lon, lat, zoom } = camera;
  const { shade, variation, grid, haze } = palette.depth;
  const hazeColor = channels(palette.glow).map((v) => v / 255);
  const uniforms = useDerivedValue(() => {
    const { cx, cy, r } = discFor(width, height, zoom.value);
    const t = viewTrig(lon.value, lat.value);
    return {
      center: [cx, cy],
      radius: r,
      view: [t.cosL, t.sinL, t.cosP, t.sinP],
      mapSize: [ID_MAP_WIDTH, ID_MAP_HEIGHT],
      depth: [shade, variation, grid, haze],
      hazeColor,
    };
  });

  return (
    <Fill>
      <Shader source={globeShader} uniforms={uniforms}>
        <ImageShader image={ids} sampling={EXACT} />
        <ImageShader image={lookup} sampling={EXACT} />
      </Shader>
    </Fill>
  );
}
