// Explore tab — the atlas globe. Tap any country to see its flag and where it
// sits; countries with content open their page.

import { useCallback, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';
import { TOUCHABLE_CONTINENTS } from '@wandolo/shared';
import { viewOfCountry } from '@/atlas/camera';
import { CONTINENT_VIEWS } from '@/atlas/continents';
import { hapticSelect } from '@/atlas/haptics';
import { sampleStates } from '@/atlas/progress';
import type { AtlasCountry, CameraTarget } from '@/atlas/types';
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
  const { content, states } = useAtlas();
  const [area, onLayout] = useLayoutSize();
  const [selected, setSelected] = useState<AtlasCountry | null>(null);
  const [focus, setFocus] = useState<CameraTarget | null>(null);
  const [onScreen, setOnScreen] = useState(true);
  // Design preview only: shows how progress will paint the globe.
  const [preview, setPreview] = useState(false);

  useFocusEffect(
    useCallback(() => {
      setOnScreen(true);
      return () => setOnScreen(false);
    }, []),
  );

  const sample = useMemo(() => sampleStates([...loadWorld().countries.keys()]), []);
  const marks = useMemo(
    () => (selected ? { [selected.code]: 'selected' as const } : {}),
    [selected],
  );

  const select = (country: AtlasCountry | null) => {
    if (country) hapticSelect();
    setSelected(country);
    setFocus(country && viewOfCountry(country));
  };

  const known = selected ? content.get(selected.code) : undefined;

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
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
        >
          <View pointerEvents="none">
            <Title1 color={palette.text}>Explore</Title1>
            <Caption color={palette.textDim}>Spin, pinch, tap a country</Caption>
          </View>
          <Button label="Flag & map round" size="sm" onPress={() => router.push('/atlas-round')} />
        </View>
        <View pointerEvents="box-none" style={{ gap: theme.spacing.md }}>
          {selected ? (
            <CountrySheet
              country={selected}
              name={known?.name}
              flagUrl={known?.flagUrl}
              onOpen={known ? () => router.push(`/country/${selected.code}`) : undefined}
              onClose={() => select(null)}
            />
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
                onPress={() => {
                  setSelected(null);
                  setFocus({ ...CONTINENT_VIEWS[continent] });
                }}
              />
            ))}
          </ScrollView>
        </View>
      </SafeAreaView>
    </View>
  );
}
