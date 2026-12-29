// Explore tab — the atlas globe. Tap any country to see its flag and where it
// sits; countries with content open their page.

import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useIsFocused } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';
import { TOUCHABLE_CONTINENTS } from '@wandolo/shared';
import { continentView } from '@/atlas/continents';
import { sampleStates } from '@/atlas/progress';
import { useCountrySelection } from '@/atlas/use-country-selection';
import { loadWorld } from '@/atlas/world';
import { AtlasGlobe } from '@/components/atlas/atlas-globe';
import { CountrySheet } from '@/components/atlas/country-sheet';
import { useAtlasPalette } from '@/components/atlas/use-atlas-palette';
import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { Caption, Title1 } from '@/components/typography';
import { useLayoutSize } from '@/hooks/useLayoutSize';
import { useAtlas } from '@/query/hooks/useAtlas';

export default function ExploreScreen(): React.ReactElement {
  const { theme } = useUnistyles();
  const palette = useAtlasPalette();
  const { states } = useAtlas();
  const [area, onLayout] = useLayoutSize();
  const { selected, focus, marks, select, lookAt } = useCountrySelection();
  const onScreen = useIsFocused();
  // Design preview only: shows how progress will paint the globe.
  const [preview, setPreview] = useState(false);

  const sample = useMemo(() => sampleStates([...loadWorld().countries.keys()]), []);
  return (
    <View style={{ flex: 1, backgroundColor: palette.space }} onLayout={onLayout}>
      {area.width > 0 ? (
        <AtlasGlobe
          width={area.width}
          height={area.height}
          states={preview ? sample : states}
          marks={marks}
          focus={focus}
          spin={onScreen && !selected}
          onSelect={select}
        />
      ) : null}
      {/* Keeps the title readable when land is zoomed up behind it. */}
      <LinearGradient
        pointerEvents="none"
        colors={[palette.space, `${palette.space}00`]}
        style={{ position: 'absolute', top: 0, right: 0, left: 0, height: 170 }}
      />
      <SafeAreaView
        edges={['top']}
        pointerEvents="box-none"
        style={{
          position: 'absolute',
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          padding: theme.spacing.base,
          justifyContent: 'space-between',
        }}
      >
        <View
          pointerEvents="box-none"
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: theme.spacing.sm,
          }}
        >
          {/* Gives way to the buttons on a narrow phone. */}
          <View pointerEvents="none" style={{ flexShrink: 1 }}>
            <Title1 color={palette.text}>Explore</Title1>
            <Caption color={palette.textDim}>Spin, pinch, tap a country</Caption>
          </View>
          <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
            <Button label="Daily puzzle" size="sm" onPress={() => router.push('/daily')} />
            <Button
              label="Trainer"
              size="sm"
              variant="secondary"
              onPress={() => router.push('/trainer')}
            />
          </View>
        </View>
        <View pointerEvents="box-none" style={{ gap: theme.spacing.md }}>
          {selected ? (
            <CountrySheet country={selected} onClose={() => select(null)} />
          ) : null}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: theme.spacing.sm }}
          >
            {__DEV__ ? (
              <Chip
                label="Preview progress"
                selected={preview}
                onPress={() => setPreview((v) => !v)}
              />
            ) : null}
            {TOUCHABLE_CONTINENTS.map((continent) => (
              <Chip
                key={continent}
                label={continent}
                onPress={() => lookAt(continentView(continent))}
              />
            ))}
          </ScrollView>
        </View>
      </SafeAreaView>
    </View>
  );
}
