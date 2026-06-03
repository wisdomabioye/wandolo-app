// Interactive globe (G-03, per ADR-0004): @shopify/react-native-skia + d3-geo
// orthographic projection. Country geometry comes from the shared world admin-0
// TopoJSON (G-02 asset) the PARENT loads + passes as `features`, so this stays
// asset-agnostic; the geometry math lives in lib/globe-geo.ts (unit-tested) and
// the fill rendering is shared with the flat journal map via CountryFills.
//
// Needs the native deps + the TopoJSON asset + a device — see
// docs/native-map-globe-setup.md.

import { useMemo, useState } from 'react';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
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
  const [spin, setSpin] = useState<GlobeRotation>(rotation);
  const projection = useMemo(() => createGlobeProjection(size, spin), [size, spin]);
  const highlightSet = useMemo(
    () => new Set(highlighted.map((c) => c.toUpperCase())),
    [highlighted],
  );
  const layers = useCountryLayers(projection, features, highlightSet);

  // `runOnJS(true)` runs the handlers on the JS thread — required because the d3
  // projection update (setSpin → re-render) and the hit-test aren't worklets and
  // can't execute on the UI thread.
  const drag = Gesture.Pan()
    .runOnJS(true)
    .onChange((e) => {
      // Drag to rotate: horizontal → longitude, vertical → latitude (clamped).
      setSpin((prev) => ({
        lambda: prev.lambda + e.changeX * ROTATE_SENSITIVITY,
        phi: Math.max(-90, Math.min(90, prev.phi - e.changeY * ROTATE_SENSITIVITY)),
      }));
    });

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
