// Journal world map (K-03): a flat, equal-area choropleth that fills the
// countries you've visited. Same Skia + d3-geo stack as the globe (#113) — no
// Mapbox, no token, offline. Pinch to zoom + drag to pan + double-tap to zoom
// toward a point; the country fills live in a Skia <Group transform> driven by
// shared values on the UI thread, so zoom/pan are buttery and never reproject.
// Taps invert that transform (viewport.ts) before the d3 hit-test so what's
// tapped matches what's drawn.
//
// Needs `@shopify/react-native-skia` + `d3-geo` + the G-02 asset — see
// docs/native-map-globe-setup.md.

import { useMemo } from 'react';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useDerivedValue, useSharedValue, withTiming } from 'react-native-reanimated';
import { Canvas, Group, Rect } from '@shopify/react-native-skia';
import { useUnistyles } from 'react-native-unistyles';
import { countryAtPoint, createFlatProjection, type CountryFeature } from '@/lib/globe-geo';
import { clampScale, clampTranslate, screenToContent } from '@/lib/viewport';
import { CountryFills, useCountryLayers } from './country-paths';

export interface WorldMapProps {
  width: number;
  height: number;
  features: readonly CountryFeature[];
  /** ISO-3166-1 alpha-2 codes of visited countries (e.g. `country.code`). */
  visitedCodes: readonly string[];
  onSelectCountry?: (code: string) => void;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 6;
const DOUBLE_TAP_ZOOM = 3;

export function WorldMap({
  width,
  height,
  features,
  visitedCodes,
  onSelectCountry,
}: WorldMapProps): React.ReactElement {
  const { theme } = useUnistyles();
  const projection = useMemo(
    () => createFlatProjection(width, height, features),
    [width, height, features],
  );
  const visitedSet = useMemo(
    () => new Set(visitedCodes.map((c) => c.toUpperCase())),
    [visitedCodes],
  );
  const layers = useCountryLayers(projection, features, visitedSet);

  // Viewport (UI thread). `saved*` hold the value at each gesture's start.
  const scale = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const savedScale = useSharedValue(1);
  const savedTx = useSharedValue(0);
  const savedTy = useSharedValue(0);
  const focalX = useSharedValue(0);
  const focalY = useSharedValue(0);

  const transform = useDerivedValue(() => [
    { translateX: tx.value },
    { translateY: ty.value },
    { scale: scale.value },
  ]);

  const pinch = Gesture.Pinch()
    .onBegin((e) => {
      'worklet';
      focalX.value = e.focalX;
      focalY.value = e.focalY;
    })
    .onUpdate((e) => {
      'worklet';
      const next = clampScale(savedScale.value * e.scale, MIN_ZOOM, MAX_ZOOM);
      // Keep the focal point pinned while scaling.
      const ntx = focalX.value - (next * (focalX.value - savedTx.value)) / savedScale.value;
      const nty = focalY.value - (next * (focalY.value - savedTy.value)) / savedScale.value;
      const [cx, cy] = clampTranslate(ntx, nty, next, width, height);
      scale.value = next;
      tx.value = cx;
      ty.value = cy;
    })
    .onEnd(() => {
      'worklet';
      savedScale.value = scale.value;
      savedTx.value = tx.value;
      savedTy.value = ty.value;
    });

  const pan = Gesture.Pan()
    .onChange((e) => {
      'worklet';
      const [cx, cy] = clampTranslate(
        tx.value + e.changeX,
        ty.value + e.changeY,
        scale.value,
        width,
        height,
      );
      tx.value = cx;
      ty.value = cy;
    })
    .onEnd(() => {
      'worklet';
      savedTx.value = tx.value;
      savedTy.value = ty.value;
    });

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd((e) => {
      'worklet';
      const zoomingOut = scale.value > MIN_ZOOM + 0.01;
      const target = zoomingOut ? MIN_ZOOM : DOUBLE_TAP_ZOOM;
      let ntx = 0;
      let nty = 0;
      if (!zoomingOut) {
        // Keep the tapped point fixed as we zoom toward it.
        const baseX = (e.x - tx.value) / scale.value;
        const baseY = (e.y - ty.value) / scale.value;
        [ntx, nty] = clampTranslate(e.x - target * baseX, e.y - target * baseY, target, width, height);
      }
      scale.value = withTiming(target, { duration: 200 });
      tx.value = withTiming(ntx, { duration: 200 });
      ty.value = withTiming(nty, { duration: 200 });
      savedScale.value = target;
      savedTx.value = ntx;
      savedTy.value = nty;
    });

  // Single tap → select. JS thread (d3 hit-test isn't a worklet); inverts the
  // viewport so the tap maps to the right country at any zoom. Waits for the
  // double-tap to fail (Exclusive) so a zoom gesture doesn't also navigate.
  const tap = Gesture.Tap()
    .numberOfTaps(1)
    .runOnJS(true)
    .onEnd((e) => {
      const [cx, cy] = screenToContent(e.x, e.y, scale.value, tx.value, ty.value);
      const hit = countryAtPoint(projection, features, [cx, cy]);
      if (hit) onSelectCountry?.(hit.properties.code);
    });

  const gesture = Gesture.Simultaneous(pinch, pan, Gesture.Exclusive(doubleTap, tap));

  return (
    <GestureDetector gesture={gesture}>
      <Canvas style={{ width, height }}>
        <Rect x={0} y={0} width={width} height={height} color={theme.colors.surface.inset} />
        <Group transform={transform}>
          <CountryFills
            layers={layers}
            fillColor={theme.colors.surface.background}
            highlightColor={theme.colors.brand.primary}
            strokeColor={theme.colors.content.tertiary}
          />
        </Group>
      </Canvas>
    </GestureDetector>
  );
}
