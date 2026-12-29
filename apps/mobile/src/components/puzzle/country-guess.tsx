// Guess a country by typing its name. No flags in the list: that would give
// the answer away.

import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import type { AtlasEntry } from '@wandolo/shared';
import { searchCountries } from '@/atlas/places';
import { loadWorld } from '@/atlas/world';
import { ListGroup } from '@/components/list-group';
import { SearchBar } from '@/components/search-bar';
import { SettingRow } from '@/components/setting-row';

const MAX_MATCHES = 5;

export function CountryGuess({
  entries,
  guessed,
  onGuess,
}: {
  entries: ReadonlyMap<string, AtlasEntry>;
  /** Already tried, so left out of the list. */
  guessed: readonly string[];
  onGuess: (code: string) => void;
}) {
  const { theme } = useUnistyles();
  const [query, setQuery] = useState('');
  const matches = useMemo(
    () =>
      query.trim()
        ? searchCountries(entries, query.trim())
            // Content can run ahead of the map; a guess has to be on it.
            .filter((e) => loadWorld().countries.has(e.code) && !guessed.includes(e.code))
            .slice(0, MAX_MATCHES)
        : [],
    [entries, query, guessed],
  );

  function choose(code: string): void {
    setQuery('');
    onGuess(code);
  }

  return (
    <View style={{ gap: theme.spacing.sm }}>
      <SearchBar
        value={query}
        onChangeText={setQuery}
        placeholder="Type a country"
        // Tries are few: Enter must not pick one of several for the player.
        onSubmit={() => {
          if (matches.length === 1) choose(matches[0]!.code);
        }}
      />
      {matches.length ? (
        <ListGroup>
          {matches.map((e) => (
            <SettingRow key={e.code} kind="action" label={e.name} onPress={() => choose(e.code)} />
          ))}
        </ListGroup>
      ) : null}
    </View>
  );
}
