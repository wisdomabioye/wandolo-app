// Journal world map (K-03): a flat, equal-area choropleth that fills the
// countries you've visited. Same Skia + d3-geo + TopoJSON stack as the globe
// (#113) — NO Mapbox, no access token, fully offline. The geometry math lives
// in lib/globe-geo.ts (unit-tested) and the fills are shared via CountryFills.
//
// Needs `@shopify/react-native-skia` + `d3-geo` + the G-02 TopoJSON asset — see
// docs/native-map-globe-setup.md.

import { useMemo } from 'react';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { Canvas, Rect } from '@shopify/react-native-skia';
import { useUnistyles } from 'react-native-unistyles';
import { countryAtPoint, createFlatProjection, type CountryFeature } from '@/lib/globe-geo';
import { CountryFills, useCountryPaths } from './country-paths';

export interface WorldMapProps {
  width: number;
  height: number;
  features: readonly CountryFeature[];
  /** ISO-3166-1 alpha-2 codes of visited countries (e.g. `country.code`). */
  visitedCodes: readonly string[];
  onSelectCountry?: (code: string) => void;
}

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
  const paths = useCountryPaths(projection, features);
  const visitedSet = useMemo(
    () => new Set(visitedCodes.map((c) => c.toUpperCase())),
    [visitedCodes],
  );

  // `runOnJS(true)` runs the handler on the JS thread — required because the
  // d3-geo hit-test isn't a worklet and can't execute on the UI thread.
  const tap = Gesture.Tap()
    .runOnJS(true)
    .onEnd((e) => {
      const hit = countryAtPoint(projection, features, [e.x, e.y]);
      if (hit) onSelectCountry?.(hit.properties.code);
    });

  return (
    <GestureDetector gesture={tap}>
      <Canvas style={{ width, height }}>
        <Rect x={0} y={0} width={width} height={height} color={theme.colors.surface.inset} />
        <CountryFills
          paths={paths}
          highlighted={visitedSet}
          fillColor={theme.colors.surface.background}
          highlightColor={theme.colors.brand.primary}
          strokeColor={theme.colors.content.tertiary}
        />
      </Canvas>
    </GestureDetector>
  );
}
