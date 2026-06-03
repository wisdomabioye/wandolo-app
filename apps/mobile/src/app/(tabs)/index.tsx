// Explore tab (G-03) — the interactive globe. Highlights explorable countries;
// drag to spin, tap a highlighted country to open its detail. Tapping anywhere
// else is a no-op (unseeded countries would 404). Shares the Skia + d3-geo stack
// with the journal map (#119).

import { useMemo } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';
import { Globe } from '@/components/globe';
import { Caption, Title2 } from '@/components/typography';
import { loadWorldFeatures } from '@/lib/world-features';
import { useExplorableCountryCodes } from '@/query/hooks/useCountriesList';

export default function ExploreScreen(): React.ReactElement {
  const { theme } = useUnistyles();
  const { width, height } = useWindowDimensions();
  const { data: explorableCodes = [] } = useExplorableCountryCodes();

  const features = useMemo(() => loadWorldFeatures(), []);
  const explorableSet = useMemo(
    () => new Set(explorableCodes.map((c) => c.toUpperCase())),
    [explorableCodes],
  );

  // Square globe sized to fit the viewport with breathing room for the header.
  const size = Math.min(width - theme.spacing.base * 2, height * 0.55);

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: theme.colors.surface.background }}
      edges={['top']}
    >
      <View style={{ paddingHorizontal: theme.spacing.base, paddingTop: theme.spacing.base, gap: theme.spacing.xs }}>
        <Title2>Explore</Title2>
        <Caption color={theme.colors.content.tertiary}>
          Drag to spin · tap a highlighted country to discover it
        </Caption>
      </View>
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <Globe
          size={size}
          features={features}
          highlighted={explorableCodes}
          onSelectCountry={(code) => {
            if (explorableSet.has(code.toUpperCase())) router.push(`/country/${code}`);
          }}
        />
      </View>
    </SafeAreaView>
  );
}
