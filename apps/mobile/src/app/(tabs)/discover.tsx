// Discover (Explore) tab — F-06 daily card + F-07 (recent + continent grid
// + sticky search bar). Sub-routes (search, continent, country) live as
// top-level stack routes under `app/` so the tab key stays `discover`.

import { useCallback } from 'react';
import { FlatList, RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useUnistyles } from 'react-native-unistyles';
import { useQueryClient } from '@tanstack/react-query';
import {
  Globe,
  Mountain,
  MountainSnow,
  Palmtree,
  Sailboat,
  Snowflake,
  Trees,
} from 'lucide-react-native';
import { CONTINENTS, type Continent } from '@wandolo/shared';
import { DiscoveryCard } from '@/components/cards/discovery-card';
import { CountryListCard } from '@/components/cards/country-list-card';
import { ContinentTile } from '@/components/continent-tile';
import { ErrorState } from '@/components/error-state';
import { ERROR_STATE_PRESETS } from '@/components/error-state-presets';
import { SearchBar } from '@/components/search-bar';
import { SectionHeader } from '@/components/section-header';
import { Skeleton } from '@/components/skeleton';
import { queryKeys } from '@/query/keys';
import { useDailyDiscovery } from '@/query/hooks/useDailyDiscovery';
import { useRecentsStore } from '@/stores/recents';
import type { LucideIcon } from 'lucide-react-native';

const CONTINENT_ICONS: Record<Continent, LucideIcon> = {
  Africa: Palmtree,
  'North America': Mountain,
  'South America': Trees,
  Antarctica: Snowflake,
  Asia: MountainSnow,
  Europe: Sailboat,
  Oceania: Globe,
};

export default function DiscoverScreen() {
  const { theme } = useUnistyles();
  const qc = useQueryClient();
  const { data, isLoading, isError, refetch, isRefetching } = useDailyDiscovery();
  const recent = useRecentsStore((s) => s.items);

  const onRefresh = useCallback(async () => {
    await qc.invalidateQueries({ queryKey: queryKeys.daily.today() });
  }, [qc]);

  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top']}>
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
              {...ERROR_STATE_PRESETS.networkError}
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

          {/* Continue Exploring (recent) */}
          {recent.length > 0 ? (
            <View style={{ gap: theme.spacing.sm }}>
              <SectionHeader title="Continue Exploring" />
              <FlatList
                horizontal
                showsHorizontalScrollIndicator={false}
                data={recent}
                keyExtractor={(c) => c.id}
                ItemSeparatorComponent={() => <View style={{ width: theme.spacing.sm }} />}
                renderItem={({ item }) => (
                  <View style={{ width: 240 }}>
                    <CountryListCard
                      countryName={item.name}
                      continent={item.continent}
                      flagUrl={item.flagUrl ?? item.heroImageUrl ?? ''}
                      onPress={() => router.push(`/country/${item.code}`)}
                    />
                  </View>
                )}
              />
            </View>
          ) : null}

          {/* Continent grid */}
          <View style={{ gap: theme.spacing.sm }}>
            <SectionHeader title="Explore by Continent" />
            <View
              style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                gap: theme.spacing.sm,
              }}
            >
              {CONTINENTS.map((c) => (
                <View key={c} style={{ width: '48%' }}>
                  <ContinentTile
                    continent={c}
                    Icon={CONTINENT_ICONS[c]}
                    disabled={c === 'Antarctica'}
                    onPress={() => router.push(`/continent/${c}`)}
                  />
                </View>
              ))}
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
