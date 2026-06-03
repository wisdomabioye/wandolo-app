// Interactive globe (G-03, per ADR-0004): @shopify/react-native-skia +
// d3-geo orthographic projection. Country geometry comes from a bundled world
// admin-0 TopoJSON (G-02 asset) the PARENT loads + passes as `features`, so this
// component stays asset-agnostic + the geometry logic lives in lib/globe-geo.
//
// UN-VERIFIED HERE (needs the native deps + the TopoJSON asset + a device):
//   npx expo install @shopify/react-native-skia d3-geo topojson-client
//   + bundle a world TopoJSON, convert with topojson-client `feature()`, pass in.

import { useMemo, useState } from 'react';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';
import { Canvas, Circle, Group, Path, Skia } from '@shopify/react-native-skia';
import { geoPath } from 'd3-geo';
import { useUnistyles } from 'react-native-unistyles';
import {
  countryAtPoint,
  createGlobeProjection,
  type CountryFeature,
  type GlobeRotation,
} from '@/lib/globe-geo';

export interface GlobeProps {
  size: number;
  features: readonly CountryFeature[];
  /** ISO-2 codes to highlight (e.g. visited countries). */
  highlighted?: readonly string[];
  rotation?: GlobeRotation;
  onSelectCountry?: (code: string) => void;
}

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
  const highlightSet = useMemo(() => new Set(highlighted.map((c) => c.toUpperCase())), [highlighted]);

  // Pre-compute Skia paths per country for the current orientation.
  const paths = useMemo(() => {
    const toPath = geoPath(projection);
    return features
      .map((f) => {
        const d = toPath(f);
        const sk = d ? Skia.Path.MakeFromSVGString(d) : null;
        return sk ? { code: f.properties.code, path: sk } : null;
      })
      .filter((p): p is { code: string; path: ReturnType<typeof Skia.Path.MakeFromSVGString> } => p !== null);
  }, [features, projection]);

  const drag = Gesture.Pan().onChange((e) => {
    // Drag to rotate: horizontal → longitude, vertical → latitude.
    setSpin((prev) => ({
      lambda: prev.lambda + e.changeX * 0.3,
      phi: Math.max(-90, Math.min(90, prev.phi - e.changeY * 0.3)),
    }));
  });

  const tap = Gesture.Tap().onEnd((e) => {
    const hit = countryAtPoint(projection, features, [e.x, e.y]);
    if (hit && onSelectCountry) runOnJS(onSelectCountry)(hit.properties.code);
  });

  return (
    <GestureDetector gesture={Gesture.Simultaneous(drag, tap)}>
      <Canvas style={{ width: size, height: size }}>
        <Circle cx={size / 2} cy={size / 2} r={size / 2 - 1} color={theme.colors.surface.inset} />
        <Group>
          {paths.map(({ code, path }) => (
            <Path
              key={code}
              path={path!}
              color={highlightSet.has(code) ? theme.colors.brand.primary : theme.colors.content.tertiary}
              style="fill"
            />
          ))}
        </Group>
      </Canvas>
    </GestureDetector>
  );
}
