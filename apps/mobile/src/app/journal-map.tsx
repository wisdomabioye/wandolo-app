// Journal world-map view (K-03). A flat, equal-area choropleth of your visited
// countries — same offline Skia + d3-geo + TopoJSON stack as the globe (#113),
// no Mapbox, no token. The grid view (journal tab) stays the default; this is
// the visual companion. Tap a country to open its detail.

import { useMemo } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { router, Stack } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';
import { Caption } from '@/components/typography';
import { WorldMap } from '@/components/world-map';
import { loadWorldFeatures } from '@/lib/world-features';
import { useVisitedCountryCodes } from '@/query/hooks/useJournal';
import { useAuthStore } from '@/stores/auth';

// Equal Earth's natural width:height ratio (~2.05:1) — keeps the map undistorted.
const MAP_ASPECT = 2.05;

export default function JournalMapScreen(): React.ReactElement {
  const { theme } = useUnistyles();
  const { width: windowWidth } = useWindowDimensions();
  const user = useAuthStore((s) => s.user);
  const { data: visitedCodes = [] } = useVisitedCountryCodes(Boolean(user));

  const features = useMemo(() => loadWorldFeatures(), []);
  // Only visited countries are revisitable; tapping anything else is a no-op
  // (it isn't in the journal, and unseeded countries 404 on detail).
  const visitedSet = useMemo(
    () => new Set(visitedCodes.map((c) => c.toUpperCase())),
    [visitedCodes],
  );

  const mapWidth = windowWidth - theme.spacing.base * 2;
  const mapHeight = mapWidth / MAP_ASPECT;

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: theme.colors.surface.background }}
      edges={['top']}
    >
      <Stack.Screen options={{ headerShown: true, title: 'Visited map' }} />
      <View
        style={{
          flex: 1,
          justifyContent: 'center',
          alignItems: 'center',
          gap: theme.spacing.base,
          padding: theme.spacing.base,
        }}
      >
        <View style={{ borderRadius: theme.radius.card, overflow: 'hidden' }}>
          <WorldMap
            width={mapWidth}
            height={mapHeight}
            features={features}
            visitedCodes={visitedCodes}
            onSelectCountry={(code) => {
              if (visitedSet.has(code.toUpperCase())) router.push(`/country/${code}`);
            }}
          />
        </View>
        <Caption color={theme.colors.content.tertiary}>
          {visitedCodes.length} visited · tap a country to revisit
        </Caption>
      </View>
    </SafeAreaView>
  );
}
