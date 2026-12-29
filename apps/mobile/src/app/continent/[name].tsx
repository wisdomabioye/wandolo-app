// A continent: tap a country on the map, or pick it from the list below.

import { useMemo } from 'react';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';
import { TOUCHABLE_CONTINENTS, type TouchableContinent } from '@wandolo/shared';
import { continentView } from '@/atlas/continents';
import { countriesIn } from '@/atlas/places';
import { useCountrySelection } from '@/atlas/use-country-selection';
import { loadWorld } from '@/atlas/world';
import { CountryMapList } from '@/components/atlas/country-map-list';
import { ErrorState } from '@/components/error-state';
import { ERROR_STATE_PRESETS } from '@/components/error-state-presets';
import { useAtlas } from '@/query/hooks/useAtlas';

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
  const world = loadWorld();
  const { stories, entries } = useAtlas();
  const selection = useCountrySelection(
    () => continentView(continent),
    world.countries.get(initialCode ?? '') ?? null,
  );
  const countries = useMemo(() => countriesIn(entries, continent), [entries, continent]);

  return (
    <SafeAreaView
      edges={['bottom']}
      style={{ flex: 1, backgroundColor: theme.colors.surface.background }}
    >
      <Stack.Screen options={{ title: continent, headerShown: true }} />
      <CountryMapList
        countries={countries}
        selection={selection}
        // Only this continent answers to taps.
        selectable={(code) => world.countries.get(code)!.continent === continent}
        captionOf={(c) => (stories.has(c.code) ? 'Has a story' : 'Flag and location')}
      />
    </SafeAreaView>
  );
}
