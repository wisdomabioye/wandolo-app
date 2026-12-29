// The atlas globe. Drag to spin, pinch to zoom, tap a country.

import { useMemo } from 'react';
import { Canvas } from '@shopify/react-native-skia';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { discFor } from '@/atlas/camera';
import { countryPaint } from '@/atlas/palette';
import { screenToLonLat, viewTrig } from '@/atlas/projection';
import type { AtlasCountry, CameraTarget, CountryMark, CountryState } from '@/atlas/types';
import { loadWorld } from '@/atlas/world';
import { GlobeBackdrop } from './globe-backdrop';
import { GlobeDots } from './globe-dots';
import { GlobeLand } from './globe-land';
import { useAtlasPalette } from './use-atlas-palette';
import { useGlobeCamera } from './use-globe-camera';

/** How far from a small state a tap still counts, in pixels. */
const TAP_SLACK_PX = 16;
/** A finger that travels further than this is dragging the globe, not tapping. */
const TAP_MAX_TRAVEL_PX = 8;
const NONE = {};

export interface AtlasGlobeProps {
  width: number;
  height: number;
  states?: Readonly<Record<string, CountryState>>;
  marks?: Readonly<Record<string, CountryMark>>;
  /** Fly here whenever this object changes. */
  focus?: CameraTarget | null;
  /** Turn slowly while nobody is touching it. */
  spin?: boolean;
  onSelect?: (country: AtlasCountry | null) => void;
  /** Limits what a tap can land on. All countries by default. */
  selectable?: (code: string) => boolean;
  /** Set when the globe sits inside a scrolling page. */
  inScroll?: boolean;
}

export function AtlasGlobe({
  width,
  height,
  states = NONE,
  marks = NONE,
  focus = null,
  spin = false,
  onSelect,
  selectable,
  inScroll = false,
}: AtlasGlobeProps) {
  const palette = useAtlasPalette();
  const world = loadWorld();
  const camera = useGlobeCamera({ width, height, focus, spin, inScroll });
  const paints = useMemo(
    () =>
      world.ids.map((code) =>
        countryPaint(palette, world.countries.get(code)!.continent, states[code], marks[code]),
      ),
    [world, palette, states, marks],
  );
  const layer = { world, camera, width, height, paints };

  const tap = Gesture.Tap()
    .runOnJS(true)
    .maxDistance(TAP_MAX_TRAVEL_PX)
    .enabled(Boolean(onSelect))
    .onEnd((e) => {
      const lonLat = screenToLonLat(
        e.x,
        e.y,
        viewTrig(camera.lon.value, camera.lat.value),
        discFor(width, height, camera.zoom.value),
      );
      const slack = TAP_SLACK_PX * camera.degPerPx();
      onSelect?.(lonLat && world.countryAt(lonLat, slack, selectable));
    });

  return (
    <GestureDetector gesture={Gesture.Simultaneous(camera.gesture, tap)}>
      <Canvas style={{ width, height }}>
        <GlobeBackdrop
          width={width}
          height={height}
          zoom={camera.zoom}
          palette={palette}
        />
        <GlobeLand {...layer} palette={palette} />
        <GlobeDots {...layer} marks={marks} outline={palette.text} />
      </Canvas>
    </GestureDetector>
  );
}
