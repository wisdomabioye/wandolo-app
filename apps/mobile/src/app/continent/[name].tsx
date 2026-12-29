// Continent-filtered country list. Per F-07.
//
// Reads `?continent=` from the route param, calls /countries, renders a
// FlatList of CountryListCard. Skeleton on load, ErrorState on failure,
// EmptyState when the catalog has no rows for this continent.

import { Stack, router, useLocalSearchParams } from 'expo-router';
import { FlatList, RefreshControl, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';
import { CONTINENTS, type Continent } from '@wandolo/shared';
import { CountryListCard } from '@/components/cards/country-list-card';
import { EmptyState } from '@/components/empty-state';
import { EMPTY_STATE_PRESETS } from '@/components/empty-state-presets';
import { ErrorState } from '@/components/error-state';
import { ERROR_STATE_PRESETS } from '@/components/error-state-presets';
import { Skeleton } from '@/components/skeleton';
import { useCountriesList } from '@/query/hooks/useCountriesList';
import { usePullRefresh } from '@/hooks/usePullRefresh';

function isContinent(v: string): v is Continent {
  return (CONTINENTS as readonly string[]).includes(v);
}

export default function ContinentScreen() {
  const { theme } = useUnistyles();
  const params = useLocalSearchParams<{ name: string }>();
  const name = decodeURIComponent(params.name ?? '');
  const continent = isContinent(name) ? name : null;
  const { data, isLoading, isError, refetch } = useCountriesList(
    continent ? { continent: [continent], limit: 100 } : {},
    continent !== null,
  );
  const { refreshing, onRefresh } = usePullRefresh(refetch);

  if (!continent) {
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

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <Stack.Screen options={{ title: continent, headerShown: true }} />
      {isLoading ? (
        <View style={{ padding: theme.spacing.base, gap: theme.spacing.sm }}>
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} width="100%" height={72} borderRadius={theme.radius.card} />
          ))}
        </View>
      ) : isError || !data ? (
        <ErrorState
          {...ERROR_STATE_PRESETS.loadFailed}
          action={{ label: 'Retry', onPress: () => void refetch() }}
        />
      ) : data.items.length === 0 ? (
        <EmptyState {...EMPTY_STATE_PRESETS.noSearchResults} />
      ) : (
        <FlatList
          data={data.items}
          keyExtractor={(c) => c.id}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ItemSeparatorComponent={() => <View style={{ height: theme.spacing.sm }} />}
          contentContainerStyle={{ padding: theme.spacing.base }}
          renderItem={({ item }) => (
            <CountryListCard
              code={item.code}
              name={item.name}
              caption={item.continent}
              flagUrl={item.flagUrl}
              onPress={() => router.push(`/country/${item.code}`)}
            />
          )}
        />
      )}
    </SafeAreaView>
  );
}
