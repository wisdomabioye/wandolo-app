// Journal tab — paginated list of saved countries. Per K-02 mobile wiring.

import { FlatList, Pressable, RefreshControl, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useUnistyles } from 'react-native-unistyles';
import { Map as MapIcon, Quote } from 'lucide-react-native';
import { useQueryClient } from '@tanstack/react-query';
import type { Continent } from '@wandolo/shared';
import { CountryListCard } from '@/components/cards/country-list-card';
import { EmptyState } from '@/components/empty-state';
import { EMPTY_STATE_PRESETS } from '@/components/empty-state-presets';
import { ErrorState } from '@/components/error-state';
import { ERROR_STATE_PRESETS } from '@/components/error-state-presets';
import { Skeleton } from '@/components/skeleton';
import { Body, Caption, Title2 } from '@/components/typography';
import { queryKeys } from '@/query/keys';
import { useJournalList } from '@/query/hooks/useJournal';
import { useAuthStore } from '@/stores/auth';

export default function JournalScreen() {
  const { theme } = useUnistyles();
  const qc = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const { data, isLoading, isError, refetch, isRefetching } = useJournalList(
    1,
    50,
    Boolean(user),
  );

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: theme.colors.surface.background }}
      edges={['top']}
    >
      {isLoading ? (
        <View style={{ padding: theme.spacing.base, gap: theme.spacing.sm }}>
          <Title2>Journal</Title2>
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} width="100%" height={72} borderRadius={theme.radius.card} />
          ))}
        </View>
      ) : isError || !data ? (
        <ErrorState
          {...ERROR_STATE_PRESETS.networkError}
          action={{ label: 'Retry', onPress: () => void refetch() }}
        />
      ) : data.items.length === 0 ? (
        <EmptyState {...EMPTY_STATE_PRESETS.journal} />
      ) : (
        <FlatList
          data={data.items}
          keyExtractor={(item) => item.progress.id}
          contentContainerStyle={{ padding: theme.spacing.base, gap: theme.spacing.sm }}
          ItemSeparatorComponent={() => <View style={{ height: theme.spacing.sm }} />}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => {
                void qc.invalidateQueries({
                  queryKey: queryKeys.progress.journalListPrefix(),
                });
              }}
            />
          }
          ListHeaderComponent={
            <View style={{ paddingBottom: theme.spacing.base, gap: theme.spacing.xs }}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <Title2>Journal</Title2>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="View visited countries on a map"
                  hitSlop={8}
                  onPress={() => router.push('/journal-map')}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: theme.spacing.xs,
                    paddingVertical: theme.spacing.xs,
                    paddingHorizontal: theme.spacing.sm,
                    borderRadius: theme.radius.sm,
                    backgroundColor: theme.colors.surface.inset,
                  }}
                >
                  <MapIcon size={16} color={theme.colors.brand.primary} />
                  <Caption color={theme.colors.brand.primary}>Map</Caption>
                </Pressable>
              </View>
              <Caption color={theme.colors.content.tertiary}>
                {data.total} saved · tap to revisit
              </Caption>
            </View>
          }
          renderItem={({ item }) => (
            <View style={{ gap: 4 }}>
              <CountryListCard
                countryName={item.country.name}
                continent={item.country.continent as Continent}
                flagUrl={item.country.flagUrl ?? ''}
                onPress={() => router.push(`/country/${item.country.code}`)}
              />
              {item.progress.journalNote ? (
                // Indented, accent-barred note box tucked under the card so it
                // unambiguously belongs to THIS country (separator gap > this gap).
                <View
                  style={{
                    marginLeft: theme.spacing.base,
                    marginRight: theme.spacing.sm,
                    paddingVertical: theme.spacing.sm,
                    paddingHorizontal: theme.spacing.base,
                    borderRadius: theme.radius.sm,
                    backgroundColor: theme.colors.surface.inset,
                    borderLeftWidth: 3,
                    borderLeftColor: theme.colors.brand.primary,
                    flexDirection: 'row',
                    gap: theme.spacing.xs,
                    alignItems: 'flex-start',
                  }}
                >
                  <Quote
                    size={14}
                    color={theme.colors.content.tertiary}
                    style={{ marginTop: 3 }}
                  />
                  <Body color={theme.colors.content.secondary} style={{ flex: 1 }}>
                    {item.progress.journalNote}
                  </Body>
                </View>
              ) : null}
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
}
