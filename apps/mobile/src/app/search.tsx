// Search every country by name, with recent searches and continent chips. A
// country with a story opens its page; the others open on their continent map.

import { Stack, router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';
import { Clock } from 'lucide-react-native';
import { TOUCHABLE_CONTINENTS, type AtlasEntry, type TouchableContinent } from '@wandolo/shared';
import { searchCountries } from '@/atlas/places';
import { CountryListCard } from '@/components/cards/country-list-card';
import { Chip } from '@/components/chip';
import { EmptyState } from '@/components/empty-state';
import { EMPTY_STATE_PRESETS } from '@/components/empty-state-presets';
import { ErrorState } from '@/components/error-state';
import { ERROR_STATE_PRESETS } from '@/components/error-state-presets';
import { SearchBar } from '@/components/search-bar';
import { Section } from '@/components/section';
import { Skeleton } from '@/components/skeleton';
import { Body, Caption } from '@/components/typography';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useAtlas } from '@/query/hooks/useAtlas';
import {
  addRecentSearch,
  clearRecentSearches,
  getRecentSearches,
} from '@/storage/recentSearches';

const DEBOUNCE_MS = 200;

export default function SearchScreen() {
  const { theme } = useUnistyles();
  const [query, setQuery] = useState('');
  const [recent, setRecent] = useState(() => getRecentSearches());
  const [continents, setContinents] = useState<TouchableContinent[]>([]);
  const debounced = useDebouncedValue(query.trim(), DEBOUNCE_MS);
  const hasQuery = debounced.length > 0;

  const { entries, stories, isError, refetch } = useAtlas();
  const results = useMemo(
    () => (hasQuery ? searchCountries(entries, debounced, continents) : []),
    [hasQuery, entries, debounced, continents],
  );

  function selectCountry({ code, continent }: AtlasEntry): void {
    setRecent(addRecentSearch(query.trim()));
    router.push(
      stories.has(code) ? `/country/${code}` : `/continent/${continent}?country=${code}`,
    );
  }

  function toggleContinent(c: TouchableContinent): void {
    setContinents((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));
  }

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <Stack.Screen options={{ headerShown: false }} />
      <View
        style={{
          paddingHorizontal: theme.spacing.base,
          paddingVertical: theme.spacing.sm,
          gap: theme.spacing.sm,
        }}
      >
        <SearchBar
          value={query}
          onChangeText={setQuery}
          autoFocus
          onSubmit={() => {
            if (results[0]) selectCountry(results[0]);
          }}
          onCancel={() => router.back()}
        />
        {hasQuery ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: theme.spacing.xs, paddingRight: theme.spacing.base }}
            keyboardShouldPersistTaps="handled"
          >
            {TOUCHABLE_CONTINENTS.map((c) => (
              <Chip
                key={c}
                label={c}
                selected={continents.includes(c)}
                onPress={() => toggleContinent(c)}
              />
            ))}
          </ScrollView>
        ) : null}
      </View>

      {!hasQuery ? (
        <View style={{ paddingHorizontal: theme.spacing.base, gap: theme.spacing.sm }}>
          {recent.length > 0 ? (
            <>
              <Section
                title="Recent searches"
                action={{
                  label: 'Clear',
                  onPress: () => {
                    clearRecentSearches();
                    setRecent([]);
                  },
                }}
              >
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
              </Section>
            </>
          ) : (
            <Caption color={theme.colors.content.tertiary}>
              Type to search countries by name.
            </Caption>
          )}
        </View>
      ) : isError ? (
        <ErrorState
          {...ERROR_STATE_PRESETS.loadFailed}
          action={{ label: 'Retry', onPress: () => void refetch() }}
        />
      ) : entries.size === 0 ? (
        <View style={{ paddingHorizontal: theme.spacing.base, gap: theme.spacing.sm }}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} width="100%" height={72} borderRadius={theme.radius.card} />
          ))}
        </View>
      ) : results.length === 0 ? (
        <EmptyState
          {...EMPTY_STATE_PRESETS.noSearchResults}
          title={
            continents.length > 0
              ? `No ${continents.join(', ')} matches for "${debounced}"`
              : 'No matches'
          }
        />
      ) : (
        <FlatList
          data={results}
          keyExtractor={(c) => c.code}
          ItemSeparatorComponent={() => <View style={{ height: theme.spacing.sm }} />}
          contentContainerStyle={{ padding: theme.spacing.base }}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => (
            <CountryListCard
              code={item.code}
              name={item.name}
              caption={item.continent}
              flagUrl={item.flagUrl ?? null}
              onPress={() => selectCountry(item)}
            />
          )}
        />
      )}
    </SafeAreaView>
  );
}
