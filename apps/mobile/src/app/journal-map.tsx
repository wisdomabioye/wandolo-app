// The countries in your journal, on the globe. Tap one to open it.

import { useMemo } from 'react';
import { View } from 'react-native';
import { router, Stack } from 'expo-router';
import { useIsFocused } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';
import { AtlasGlobe } from '@/components/atlas/atlas-globe';
import { useAtlasPalette } from '@/components/atlas/use-atlas-palette';
import { facingCountry } from '@/atlas/camera';
import { loadWorld } from '@/atlas/world';
import { Caption } from '@/components/typography';
import { useLayoutSize } from '@/hooks/useLayoutSize';
import { useVisitedCountryCodes } from '@/query/hooks/useJournal';

export default function JournalMapScreen(): React.ReactElement {
  const { theme } = useUnistyles();
  const palette = useAtlasPalette();
  const [area, onLayout] = useLayoutSize();
  const onScreen = useIsFocused();
  const { data: visited } = useVisitedCountryCodes();
  const marks = useMemo(
    () => Object.fromEntries((visited ?? []).map((code) => [code, 'selected' as const])),
    [visited],
  );
  // Open on a visited country, so there is something lit to see.
  const focus = useMemo(() => {
    const country = loadWorld().countries.get(visited?.[0] ?? '');
    return country ? facingCountry(country) : null;
  }, [visited]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: palette.space }} edges={['bottom']}>
      <Stack.Screen
        options={{
          headerShown: true,
          title: 'Visited map',
        }}
      />
      <View style={{ flex: 1 }} onLayout={onLayout}>
        {area.width > 0 ? (
          <AtlasGlobe
            width={area.width}
            height={area.height}
            marks={marks}
            focus={focus}
            spin={onScreen}
            onSelect={(country) => {
              // Only journal countries open; the others have nothing to revisit.
              if (country && marks[country.code]) router.push(`/country/${country.code}`);
            }}
          />
        ) : null}
      </View>
      <Caption
        color={palette.textDim}
        style={{ textAlign: 'center', padding: theme.spacing.base }}
      >
        {visited?.length ?? 0} visited · spin and pinch · tap one to revisit
      </Caption>
    </SafeAreaView>
  );
}
