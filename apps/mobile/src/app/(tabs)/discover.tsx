// Discover tab — daily card, recent countries, continents and a sticky search
// bar. Sub-routes (search, continent, country) live as
// top-level stack routes under `app/` so the tab key stays `discover`.

import { useCallback } from 'react';
import { FlatList, RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useUnistyles } from 'react-native-unistyles';
import { useQueryClient } from '@tanstack/react-query';
import { TOUCHABLE_CONTINENTS } from '@wandolo/shared';
import { countByContinent } from '@/atlas/places';
import { DiscoveryCard } from '@/components/cards/discovery-card';
import { CountryListCard } from '@/components/cards/country-list-card';
import { ContinentTile } from '@/components/continent-tile';
import { ErrorState } from '@/components/error-state';
import { ERROR_STATE_PRESETS } from '@/components/error-state-presets';
import { SearchBar } from '@/components/search-bar';
import { Section } from '@/components/section';
import { Skeleton } from '@/components/skeleton';
import { queryKeys } from '@/query/keys';
import { useAtlas } from '@/query/hooks/useAtlas';
import { useDailyDiscovery } from '@/query/hooks/useDailyDiscovery';
import { useRecentsStore } from '@/stores/recents';

export default function DiscoverScreen() {
  const { theme } = useUnistyles();
  const qc = useQueryClient();
  const { data, isLoading, isError, refetch, isRefetching } = useDailyDiscovery();
  const recent = useRecentsStore((s) => s.items);
  const { entries, stories } = useAtlas();
  const countries = countByContinent(entries.values());
  const withStory = countByContinent(stories.values());

  const onRefresh = useCallback(async () => {
    await qc.invalidateQueries({ queryKey: queryKeys.daily.today() });
  }, [qc]);

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: theme.colors.surface.background }}
      edges={['top']}
    >
      <ScrollView
        stickyHeaderIndices={[0]}
        contentContainerStyle={{ paddingBottom: theme.spacing.xl }}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={onRefresh} />}
      >
        <View
          style={{
            paddingHorizontal: theme.spacing.base,
            paddingVertical: theme.spacing.sm,
            backgroundColor: theme.colors.surface.background,
          }}
        >
          <SearchBar
            readOnly
            placeholder="Search countries"
            onPressReadOnly={() => router.push('/search')}
          />
        </View>

        <View style={{ padding: theme.spacing.base, gap: theme.spacing.lg }}>
          {/* Daily discovery */}
          {isLoading ? (
            <Skeleton width="100%" height={220} borderRadius={theme.radius.card} />
          ) : isError || !data || !data.country.heroImageUrl ? (
            <ErrorState
              {...ERROR_STATE_PRESETS.loadFailed}
              action={{ label: 'Retry', onPress: () => void refetch() }}
            />
          ) : (
            <DiscoveryCard
              label="Today's discovery"
              countryName={data.country.name}
              previewFact={data.previewFact}
              heroImageUrl={data.country.heroImageUrl}
              explored={data.userExplored}
              onPress={() => router.push(`/country/${data.country.code}`)}
            />
          )}

          {recent.length > 0 ? (
            <Section title="Continue exploring">
              <FlatList
                horizontal
                showsHorizontalScrollIndicator={false}
                data={recent}
                keyExtractor={(c) => c.id}
                ItemSeparatorComponent={() => <View style={{ width: theme.spacing.sm }} />}
                renderItem={({ item }) => (
                  <View style={{ width: 260 }}>
                    <CountryListCard
                      code={item.code}
                      name={item.name}
                      caption={item.continent}
                      flagUrl={item.flagUrl}
                      onPress={() => router.push(`/country/${item.code}`)}
                    />
                  </View>
                )}
              />
            </Section>
          ) : null}

          <Section title="Explore by continent">
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
              {TOUCHABLE_CONTINENTS.map((c) => (
                <View key={c} style={{ width: '48%', flexGrow: 1 }}>
                  <ContinentTile
                    continent={c}
                    subtitle={`${withStory[c] ?? 0} stories · ${countries[c] ?? 0} countries`}
                    onPress={() => router.push(`/continent/${c}`)}
                  />
                </View>
              ))}
            </View>
          </Section>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
