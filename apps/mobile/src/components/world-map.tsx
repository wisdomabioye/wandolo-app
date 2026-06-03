// World map of visited countries (K-03). Highlights the visited set on Mapbox's
// built-in admin-0 boundaries — no own geometry needed; we just supply the ISO
// filter (see lib/visited-filter, unit-tested). The pure filter is verified;
// THIS component needs `@rnmapbox/maps` + EXPO_PUBLIC_MAPBOX_TOKEN + a device.
//
// Install: `npx expo install @rnmapbox/maps`, add its config plugin to
// app.config.ts, set EXPO_PUBLIC_MAPBOX_TOKEN, rebuild the dev client.

import Mapbox, { Camera, FillLayer, MapView, VectorSource } from '@rnmapbox/maps';
import { View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { getEnv } from '@/config/env';
import {
  MAPBOX_COUNTRY_SOURCE,
  MAPBOX_COUNTRY_SOURCE_LAYER,
  visitedCountriesFilter,
} from '@/lib/visited-filter';

// Module-init: Mapbox needs the access token before any map mounts.
Mapbox.setAccessToken(getEnv().EXPO_PUBLIC_MAPBOX_TOKEN ?? null);

export interface WorldMapProps {
  /** ISO-3166-1 alpha-2 codes of visited countries (e.g. `country.code`). */
  visitedCodes: readonly string[];
}

export function WorldMap({ visitedCodes }: WorldMapProps): React.ReactElement {
  const { theme } = useUnistyles();
  return (
    <View style={{ flex: 1 }}>
      <MapView style={{ flex: 1 }} styleURL={Mapbox.StyleURL.Light} compassEnabled={false}>
        <Camera zoomLevel={0.8} centerCoordinate={[0, 20]} animationDuration={0} />
        <VectorSource id="country-boundaries" url={MAPBOX_COUNTRY_SOURCE}>
          <FillLayer
            id="visited-fill"
            sourceID="country-boundaries"
            sourceLayerID={MAPBOX_COUNTRY_SOURCE_LAYER}
            filter={visitedCountriesFilter(visitedCodes)}
            style={{ fillColor: theme.colors.brand.primary, fillOpacity: 0.55 }}
          />
        </VectorSource>
      </MapView>
    </View>
  );
}
