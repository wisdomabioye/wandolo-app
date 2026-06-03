// Shared Skia geometry layer for BOTH the globe (#113) and the flat journal map
// (#119): turn d3-geo features into Skia paths for the current projection, then
// render them as fills with the visited set highlighted. Keeping this in one
// place is why the globe + map don't duplicate the geoPath→Skia loop.
//
// Needs `@shopify/react-native-skia` + `d3-geo` (install per
// docs/native-map-globe-setup.md). The projection math it consumes lives in
// lib/globe-geo.ts and is unit-tested dep-free.

import { useMemo } from 'react';
import { Group, Path, Skia, type SkPath } from '@shopify/react-native-skia';
import { geoPath, type GeoProjection } from 'd3-geo';
import type { CountryFeature } from '@/lib/globe-geo';

export interface CountryPath {
  code: string;
  path: SkPath;
}

/** Build one Skia path per feature for `projection`. Features the projection
 *  can't render (fully back-clipped on the globe) are dropped. */
export function useCountryPaths(
  projection: GeoProjection,
  features: readonly CountryFeature[],
): CountryPath[] {
  return useMemo(() => {
    const toSvg = geoPath(projection);
    const out: CountryPath[] = [];
    for (const feature of features) {
      const d = toSvg(feature);
      if (!d) continue;
      const path = Skia.Path.MakeFromSVGString(d);
      if (path) out.push({ code: feature.properties.code, path });
    }
    return out;
  }, [projection, features]);
}

export interface CountryFillsProps {
  paths: readonly CountryPath[];
  /** Uppercased ISO-2 codes to paint with `highlightColor`. */
  highlighted: ReadonlySet<string>;
  fillColor: string;
  highlightColor: string;
  strokeColor?: string;
}

/** Render the country fills, highlighting the visited set. */
export function CountryFills({
  paths,
  highlighted,
  fillColor,
  highlightColor,
  strokeColor,
}: CountryFillsProps): React.ReactElement {
  return (
    <Group>
      {paths.map(({ code, path }) => (
        <Group key={code}>
          <Path path={path} color={highlighted.has(code) ? highlightColor : fillColor} style="fill" />
          {strokeColor ? <Path path={path} color={strokeColor} style="stroke" strokeWidth={0.5} /> : null}
        </Group>
      ))}
    </Group>
  );
}
