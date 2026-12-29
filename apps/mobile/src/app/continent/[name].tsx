// A continent: tap a country on the map, or pick it from the list below.

import { useMemo } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';
import { TOUCHABLE_CONTINENTS, type TouchableContinent } from '@wandolo/shared';
import { continentView } from '@/atlas/continents';
import { countriesIn } from '@/atlas/places';
import { useCountrySelection } from '@/atlas/use-country-selection';
import { loadWorld } from '@/atlas/world';
import { AtlasGlobe } from '@/components/atlas/atlas-globe';
import { CountrySheet } from '@/components/atlas/country-sheet';
import { useAtlasPalette } from '@/components/atlas/use-atlas-palette';
import { CountryListCard } from '@/components/cards/country-list-card';
import { ErrorState } from '@/components/error-state';
import { ERROR_STATE_PRESETS } from '@/components/error-state-presets';
import { Skeleton } from '@/components/skeleton';
import { useLayoutSize } from '@/hooks/useLayoutSize';
import { usePullRefresh } from '@/hooks/usePullRefresh';
import { useAtlas } from '@/query/hooks/useAtlas';

/** Share of the screen the map takes; the list has the rest. */
const MAP_SHARE = 0.5;

function isContinent(v: string): v is TouchableContinent {
  return (TOUCHABLE_CONTINENTS as readonly string[]).includes(v);
}

export default function ContinentScreen() {
  const { name, country } = useLocalSearchParams<{ name: string; country?: string }>();
  const continent = decodeURIComponent(name ?? '');

  if (!isContinent(continent)) {
    return (
      <SafeAreaView style={{ flex: 1 }}>
        <Stack.Screen options={{ title: 'Not found', headerShown: true }} />
        <ErrorState
          {...ERROR_STATE_PRESETS.countryNotFound}
          action={{ label: 'Go back', onPress: () => router.back() }}
        />
      </SafeAreaView>
    );
  }
  return <Continent continent={continent} initialCode={country} />;
}

function Continent({
  continent,
  initialCode,
}: {
  continent: TouchableContinent;
  /** A country to open on. */
  initialCode?: string;
}) {
  const { theme } = useUnistyles();
  const palette = useAtlasPalette();
  const world = loadWorld();
  const { stories, entries, states, isError, refetch } = useAtlas();
  const { refreshing, onRefresh } = usePullRefresh(refetch);
  const [area, onLayout] = useLayoutSize();
  const { selected, focus, marks, select } = useCountrySelection(
    () => continentView(continent),
    world.countries.get(initialCode ?? '') ?? null,
  );
  const countries = useMemo(() => countriesIn(entries, continent), [entries, continent]);
  const mapHeight = area.height * MAP_SHARE;

  return (
    <SafeAreaView
      edges={['bottom']}
      style={{ flex: 1, backgroundColor: theme.colors.surface.background }}
    >
      <Stack.Screen options={{ title: continent, headerShown: true }} />
      <View style={{ flex: 1 }} onLayout={onLayout}>
        {area.width > 0 ? (
          <View style={{ backgroundColor: palette.space }}>
            <AtlasGlobe
              width={area.width}
              height={mapHeight}
              states={states}
              marks={marks}
              focus={focus}
              // Only this continent answers to taps; the sea clears the pick.
              onSelect={(country) => {
                if (!country || country.continent === continent) select(country);
              }}
            />
          </View>
        ) : null}
        {isError ? (
          <ErrorState
            {...ERROR_STATE_PRESETS.loadFailed}
            action={{ label: 'Retry', onPress: () => void refetch() }}
          />
        ) : entries.size === 0 ? (
          <View style={{ padding: theme.spacing.base, gap: theme.spacing.sm }}>
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} width="100%" height={72} borderRadius={theme.radius.card} />
            ))}
          </View>
        ) : (
          <FlatList
            data={countries}
            keyExtractor={(c) => c.code}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
            ItemSeparatorComponent={() => <View style={{ height: theme.spacing.sm }} />}
            contentContainerStyle={{ padding: theme.spacing.base }}
            renderItem={({ item }) => (
              <CountryListCard
                code={item.code}
                name={item.name}
                caption={stories.has(item.code) ? 'Has a story' : 'Flag and location'}
                flagUrl={item.flagUrl ?? null}
                onPress={() => select(world.countries.get(item.code) ?? null)}
              />
            )}
          />
        )}
        {selected ? (
          <View
            style={{
              position: 'absolute',
              right: theme.spacing.base,
              bottom: theme.spacing.base,
              left: theme.spacing.base,
            }}
          >
            <CountrySheet country={selected} onClose={() => select(null)} />
          </View>
        ) : null}
      </View>
    </SafeAreaView>
  );
}
