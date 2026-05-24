// Search screen — F-08. Autocomplete via /countries?search=, recent
// searches when empty, prepended on selection.

import { Stack, router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';
import { Clock } from 'lucide-react-native';
import { CountryListCard } from '@/components/cards/country-list-card';
import { EmptyState } from '@/components/empty-state';
import { EMPTY_STATE_PRESETS } from '@/components/empty-state-presets';
import { ErrorState } from '@/components/error-state';
import { ERROR_STATE_PRESETS } from '@/components/error-state-presets';
import { SearchBar } from '@/components/search-bar';
import { SectionHeader } from '@/components/section-header';
import { Skeleton } from '@/components/skeleton';
import { Body, Caption } from '@/components/typography';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useCountriesList } from '@/query/hooks/useCountriesList';
import { addRecentSearch, clearRecentSearches, getRecentSearches } from '@/storage/recentSearches';

const DEBOUNCE_MS = 200;

export default function SearchScreen() {
  const { theme } = useUnistyles();
  const [query, setQuery] = useState('');
  const [recent, setRecent] = useState(() => getRecentSearches());
  const debounced = useDebouncedValue(query.trim(), DEBOUNCE_MS);
  const hasQuery = debounced.length > 0;

  const { data, isFetching, isError, refetch } = useCountriesList(
    hasQuery ? { search: debounced, limit: 20 } : {},
    hasQuery,
  );

  function selectCountry(code: string): void {
    setRecent(addRecentSearch(query.trim()));
    router.push(`/country/${code}`);
  }

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <Stack.Screen options={{ headerShown: false }} />
      <View
        style={{
          paddingHorizontal: theme.spacing.base,
          paddingVertical: theme.spacing.sm,
        }}
      >
        <SearchBar
          value={query}
          onChangeText={setQuery}
          autoFocus
          onSubmit={() => {
            if (data?.items[0]) selectCountry(data.items[0].code);
          }}
          onCancel={() => router.back()}
        />
      </View>

      {!hasQuery ? (
        <View style={{ paddingHorizontal: theme.spacing.base, gap: theme.spacing.sm }}>
          {recent.length > 0 ? (
            <>
              <SectionHeader
                title="Recent searches"
                action={{
                  label: 'Clear',
                  onPress: () => {
                    clearRecentSearches();
                    setRecent([]);
                  },
                }}
              />
              {recent.map((q) => (
                <Pressable
                  key={q}
                  onPress={() => setQuery(q)}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: theme.spacing.sm,
                    paddingVertical: theme.spacing.sm,
                  }}
                >
                  <Clock size={16} color={theme.colors.content.tertiary} />
                  <Body>{q}</Body>
                </Pressable>
              ))}
            </>
          ) : (
            <Caption color={theme.colors.content.tertiary}>
              Type to search 50+ countries by name.
            </Caption>
          )}
        </View>
      ) : isFetching && !data ? (
        <View style={{ paddingHorizontal: theme.spacing.base, gap: theme.spacing.sm }}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} width="100%" height={72} borderRadius={theme.radius.card} />
          ))}
        </View>
      ) : isError ? (
        <ErrorState
          {...ERROR_STATE_PRESETS.networkError}
          action={{ label: 'Retry', onPress: () => void refetch() }}
        />
      ) : !data || data.items.length === 0 ? (
        <EmptyState {...EMPTY_STATE_PRESETS.noSearchResults} />
      ) : (
        <FlatList
          data={data.items}
          keyExtractor={(c) => c.id}
          ItemSeparatorComponent={() => <View style={{ height: theme.spacing.sm }} />}
          contentContainerStyle={{ padding: theme.spacing.base }}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => (
            <CountryListCard
              countryName={item.name}
              continent={item.continent}
              flagUrl={item.flagUrl ?? ''}
              onPress={() => selectCountry(item.code)}
            />
          )}
        />
      )}
    </SafeAreaView>
  );
}
