// Shared Skia geometry layer for BOTH the globe (#113) and the flat journal map
// (#119): turn d3-geo features into Skia paths for the current projection, then
// render them as fills with the highlighted set picked out.
//
// Perf: the globe reprojects ~175 countries every drag frame, so this is the hot
// path. Two optimizations keep rotation smooth:
//   1. geoPath draws STRAIGHT into Skia via a canvas-context adapter — no
//      SVG-string build+parse round-trip.
//   2. Countries are MERGED into 3 paths (base fill / highlight fill / all
//      borders) so each frame renders 3 Skia nodes, not ~350. Tap hit-testing is
//      unaffected — it uses the d3 features (countryAtPoint), not these paths.
//
// Needs `@shopify/react-native-skia` + `d3-geo`. Projection math lives in
// lib/globe-geo.ts (unit-tested dep-free).

import { useMemo } from 'react';
import { Group, Path, Skia, type SkPath } from '@shopify/react-native-skia';
import { geoPath, type GeoContext, type GeoProjection } from 'd3-geo';
import type { CountryFeature } from '@/lib/globe-geo';

export interface CountryLayers {
  /** Non-highlighted countries, merged into one path. */
  base: SkPath;
  /** Highlighted (visited / explorable) countries, merged into one path. */
  highlight: SkPath;
}

/** Adapt a Skia path to d3-geo's canvas-like context so `geoPath` draws straight
 *  into it, skipping the SVG-string build + parse. */
function skiaContext(path: SkPath): GeoContext {
  return {
    beginPath() {},
    moveTo(x, y) {
      path.moveTo(x, y);
    },
    lineTo(x, y) {
      path.lineTo(x, y);
    },
    arc(x, y, r) {
      path.addCircle(x, y, r); // only hit for Point geometries; countries are polygons
    },
    closePath() {
      path.close();
    },
  };
}

/** Build the two merged fill paths for `projection`, routing each country to the
 *  base or highlight path by the `highlighted` ISO-code set. Each feature projects
 *  STRAIGHT into its target path — no per-feature temp allocation. Borders come
 *  from stroking these same paths (see CountryFills). */
export function useCountryLayers(
  projection: GeoProjection,
  features: readonly CountryFeature[],
  highlighted: ReadonlySet<string>,
): CountryLayers {
  return useMemo(() => {
    const base = Skia.Path.Make();
    const highlight = Skia.Path.Make();
    const draw = geoPath(projection);
    const baseCtx = skiaContext(base);
    const highlightCtx = skiaContext(highlight);
    for (const feature of features) {
      draw.context(highlighted.has(feature.properties.code) ? highlightCtx : baseCtx)(feature);
    }
    draw.context(null);
    return { base, highlight };
  }, [projection, features, highlighted]);
}

export interface CountryFillsProps {
  layers: CountryLayers;
  fillColor: string;
  highlightColor: string;
  strokeColor?: string;
}

/** Render the merged country layers: base fill, highlight fill, then borders
 *  (stroking the same two paths keeps neighbours visually separated). */
export function CountryFills({
  layers,
  fillColor,
  highlightColor,
  strokeColor,
}: CountryFillsProps): React.ReactElement {
  return (
    <Group>
      <Path path={layers.base} color={fillColor} style="fill" />
      <Path path={layers.highlight} color={highlightColor} style="fill" />
      {strokeColor ? (
        <Path path={layers.base} color={strokeColor} style="stroke" strokeWidth={0.5} />
      ) : null}
      {strokeColor ? (
        <Path path={layers.highlight} color={strokeColor} style="stroke" strokeWidth={0.5} />
      ) : null}
    </Group>
  );
}
