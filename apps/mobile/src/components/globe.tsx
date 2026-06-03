// Interactive globe (G-03, per ADR-0004): @shopify/react-native-skia + d3-geo
// orthographic projection. Country geometry comes from the shared world admin-0
// GeoJSON (G-02 asset) the PARENT loads + passes as `features`, so this stays
// asset-agnostic; the geometry math lives in lib/globe-geo.ts (unit-tested) and
// the fill rendering is shared with the flat journal map via CountryFills.
//
// Smooth-drag architecture: the pan gesture updates a reanimated shared value on
// the UI THREAD (no per-event hop to JS, no coalescing), and a throttled reaction
// pushes the latest rotation into React state — at most ONE reprojection in flight
// at a time, so the d3 rebuild (which must run in JS) never queues up and lags.
// On release we settle on the exact final rotation.
//
// Needs the native deps + the GeoJSON asset + a device — see
// docs/native-map-globe-setup.md.

import { useCallback, useMemo, useState } from 'react';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS, useAnimatedReaction, useSharedValue } from 'react-native-reanimated';
import { Canvas, Circle, Group } from '@shopify/react-native-skia';
import { useUnistyles } from 'react-native-unistyles';
import {
  countryAtPoint,
  createGlobeProjection,
  type CountryFeature,
  type GlobeRotation,
} from '@/lib/globe-geo';
import { CountryFills, useCountryLayers } from './country-paths';

export interface GlobeProps {
  size: number;
  features: readonly CountryFeature[];
  /** ISO-2 codes to highlight (e.g. visited countries). */
  highlighted?: readonly string[];
  rotation?: GlobeRotation;
  onSelectCountry?: (code: string) => void;
}

const ROTATE_SENSITIVITY = 0.3; // degrees of globe rotation per px dragged

export function Globe({
  size,
  features,
  highlighted = [],
  rotation = { lambda: 0, phi: -20 },
  onSelectCountry,
}: GlobeProps): React.ReactElement {
  const { theme } = useUnistyles();

  // `rot` is the live rotation, written on the UI thread by the pan gesture.
  // `spin` is the React-state mirror that drives the (JS-thread) d3 reprojection.
  const rot = useSharedValue<GlobeRotation>(rotation);
  const [spin, setSpin] = useState<GlobeRotation>(rotation);
  const renderPending = useSharedValue(false);

  // Apply a rotation, then release the throttle on the NEXT frame (via rAF, not a
  // React commit — so an equal-value setSpin that React skips can't wedge the
  // throttle on). This caps reprojections at ~one per frame.
  const applySpin = useCallback(
    (next: GlobeRotation) => {
      setSpin(next);
      requestAnimationFrame(() => {
        renderPending.value = false;
      });
    },
    [renderPending],
  );

  // Throttle UI-thread rotation → JS reprojection: skip while a rebuild is in
  // flight, then pick up the LATEST rotation on the next frame, instead of
  // flooding one reprojection per gesture event.
  useAnimatedReaction(
    () => rot.value,
    (current) => {
      if (renderPending.value) return;
      renderPending.value = true;
      runOnJS(applySpin)(current);
    },
  );

  const projection = useMemo(() => createGlobeProjection(size, spin), [size, spin]);
  const highlightSet = useMemo(
    () => new Set(highlighted.map((c) => c.toUpperCase())),
    [highlighted],
  );
  const layers = useCountryLayers(projection, features, highlightSet);

  const drag = Gesture.Pan()
    .onChange((e) => {
      'worklet';
      // Drag to rotate: horizontal → longitude, vertical → latitude (clamped).
      rot.value = {
        lambda: rot.value.lambda + e.changeX * ROTATE_SENSITIVITY,
        phi: Math.max(-90, Math.min(90, rot.value.phi - e.changeY * ROTATE_SENSITIVITY)),
      };
    })
    .onEnd(() => {
      'worklet';
      runOnJS(setSpin)(rot.value); // settle on the exact final rotation
    });

  // Tap stays on the JS thread (`runOnJS(true)`) — the d3 hit-test isn't a worklet.
  const tap = Gesture.Tap()
    .runOnJS(true)
    .onEnd((e) => {
      // Orthographic `invert` clamps points outside the globe disk to the rim
      // instead of returning null, so a corner tap would hit a rim country. Guard
      // by ignoring taps beyond the sphere radius before hit-testing.
      const r = size / 2;
      const dx = e.x - r;
      const dy = e.y - r;
      if (dx * dx + dy * dy > r * r) return;
      const hit = countryAtPoint(projection, features, [e.x, e.y]);
      if (hit) onSelectCountry?.(hit.properties.code);
    });

  return (
    <GestureDetector gesture={Gesture.Simultaneous(drag, tap)}>
      <Canvas style={{ width: size, height: size }}>
        <Circle cx={size / 2} cy={size / 2} r={size / 2 - 1} color={theme.colors.surface.inset} />
        <Group>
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
