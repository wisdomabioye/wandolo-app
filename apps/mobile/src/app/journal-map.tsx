// Journal world-map view (K-03). A full-screen, pinch/pan/double-tap-zoomable
// choropleth of your visited countries — same offline Skia + d3-geo stack as the
// globe (#113), no Mapbox, no token. The grid view (journal tab) stays the
// default; this is the visual companion. Tap a visited country to open its detail.

import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { router, Stack } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';
import { Caption } from '@/components/typography';
import { WorldMap } from '@/components/world-map';
import { loadWorldFeatures } from '@/lib/world-features';
import { useVisitedCountryCodes } from '@/query/hooks/useJournal';
import { useAuthStore } from '@/stores/auth';

export default function JournalMapScreen(): React.ReactElement {
  const { theme } = useUnistyles();
  const user = useAuthStore((s) => s.user);
  const { data: visitedCodes = [] } = useVisitedCountryCodes(Boolean(user));

  const features = useMemo(() => loadWorldFeatures(), []);
  // Only visited countries are revisitable; tapping anything else is a no-op
  // (it isn't in the journal, and unseeded countries 404 on detail).
  const visitedSet = useMemo(
    () => new Set(visitedCodes.map((c) => c.toUpperCase())),
    [visitedCodes],
  );

  // Measure the body so the Skia canvas fills it exactly (full-screen below header).
  const [box, setBox] = useState<{ width: number; height: number } | null>(null);

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: theme.colors.surface.inset }}
      edges={['bottom']}
    >
      <Stack.Screen options={{ headerShown: true, title: 'Visited map' }} />
      <View
        style={{ flex: 1 }}
        onLayout={(e) =>
          setBox({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })
        }
      >
        {box ? (
          <WorldMap
            width={box.width}
            height={box.height}
            features={features}
            visitedCodes={visitedCodes}
            onSelectCountry={(code) => {
              if (visitedSet.has(code.toUpperCase())) router.push(`/country/${code}`);
            }}
          />
        ) : null}
        {/* Floating hint pill — also surfaces pinch-to-zoom for discoverability. */}
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            bottom: theme.spacing.base,
            alignSelf: 'center',
            paddingVertical: theme.spacing.xs,
            paddingHorizontal: theme.spacing.base,
            borderRadius: theme.radius.card,
            backgroundColor: theme.colors.surface.background,
            opacity: 0.92,
          }}
        >
          <Caption color={theme.colors.content.tertiary}>
            {visitedCodes.length} visited · pinch to zoom · tap to revisit
          </Caption>
        </View>
      </View>
    </SafeAreaView>
  );
}
