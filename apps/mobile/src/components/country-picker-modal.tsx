// CountryPickerModal — full-height sheet for choosing a country to challenge
// (H-00 "Take a Quick Challenge" flow). Reuses the search infrastructure
// (debounced `useCountriesList` + `SearchBar` + `CountryListCard`) rather than
// introducing a parallel browse surface.
//
// Browse (empty query) shows the first page alphabetically; typing filters via
// the catalog search. Selecting a row hands its ISO code back to the
// caller, which navigates to the challenge intro and closes the sheet.

import { Modal, FlatList, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useState } from 'react';
import { useUnistyles } from 'react-native-unistyles';
import { CountryListCard } from './cards/country-list-card';
import { EmptyState } from './empty-state';
import { EMPTY_STATE_PRESETS } from './empty-state-presets';
import { SearchBar } from './search-bar';
import { Skeleton } from './skeleton';
import { Title2 } from './typography';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useCountriesList } from '@/query/hooks/useCountriesList';

const SEARCH_DEBOUNCE_MS = 250;
const PAGE_LIMIT = 20;

export interface CountryPickerModalProps {
  visible: boolean;
  /** Receives the selected country's ISO alpha-2 code. */
  onSelect: (code: string) => void;
  onClose: () => void;
}

export function CountryPickerModal({ visible, onSelect, onClose }: CountryPickerModalProps) {
  const { theme } = useUnistyles();
  const [query, setQuery] = useState('');
  const debounced = useDebouncedValue(query.trim(), SEARCH_DEBOUNCE_MS);

  const { data, isLoading } = useCountriesList(
    debounced.length > 0
      ? { search: debounced, limit: PAGE_LIMIT }
      : { limit: PAGE_LIMIT },
    visible,
  );

  function handleSelect(code: string): void {
    setQuery('');
    onSelect(code);
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView
        style={{ flex: 1, backgroundColor: theme.colors.surface.background }}
        edges={['top', 'left', 'right']}
      >
        <View style={{ padding: theme.spacing.base, gap: theme.spacing.sm }}>
          <Title2>Pick a country</Title2>
          <SearchBar
            value={query}
            onChangeText={setQuery}
            onCancel={onClose}
            placeholder="Search countries"
            autoFocus
          />
        </View>

        {isLoading ? (
          <View style={{ padding: theme.spacing.base, gap: theme.spacing.sm }}>
            {[0, 1, 2, 3, 4].map((i) => (
              <Skeleton key={i} width="100%" height={72} borderRadius={theme.radius.card} />
            ))}
          </View>
        ) : !data || data.items.length === 0 ? (
          <EmptyState
            {...EMPTY_STATE_PRESETS.noSearchResults}
            description={
              debounced.length > 0
                ? `No countries match "${debounced}".`
                : 'No countries available right now.'
            }
          />
        ) : (
          <FlatList
            data={data.items}
            keyExtractor={(c) => c.id}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              padding: theme.spacing.base,
              paddingTop: 0,
              gap: theme.spacing.sm,
            }}
            renderItem={({ item }) => (
              <CountryListCard
                code={item.code}
                name={item.name}
                caption={item.continent}
                flagUrl={item.flagUrl}
                onPress={() => handleSelect(item.code)}
              />
            )}
          />
        )}
      </SafeAreaView>
    </Modal>
  );
}
