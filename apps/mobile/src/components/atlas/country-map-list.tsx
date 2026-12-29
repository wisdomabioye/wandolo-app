// A set of countries: tap one on the map, or pick it from the list below.

import { FlatList, RefreshControl, View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import type { AtlasEntry } from '@wandolo/shared';
import type { useCountrySelection } from '@/atlas/use-country-selection';
import type { CountryMark } from '@/atlas/types';
import { loadWorld } from '@/atlas/world';
import { CountryListCard } from '@/components/cards/country-list-card';
import { ErrorState } from '@/components/error-state';
import { ERROR_STATE_PRESETS } from '@/components/error-state-presets';
import { Skeleton } from '@/components/skeleton';
import { useLayoutSize } from '@/hooks/useLayoutSize';
import { usePullRefresh } from '@/hooks/usePullRefresh';
import { useAtlas } from '@/query/hooks/useAtlas';
import { AtlasGlobe } from './atlas-globe';
import { CountrySheet } from './country-sheet';
import { useAtlasPalette } from './use-atlas-palette';

/** Share of the screen the map takes; the list has the rest. */
const MAP_SHARE = 0.5;

export function CountryMapList({
  countries,
  selection,
  marks = selection.marks,
  selectable,
  captionOf,
  header,
}: {
  countries: AtlasEntry[];
  selection: ReturnType<typeof useCountrySelection>;
  /** What the map highlights; the picked country by default. */
  marks?: Readonly<Record<string, CountryMark>>;
  /** Which countries answer to taps; a tap elsewhere clears the pick. */
  selectable: (code: string) => boolean;
  captionOf: (entry: AtlasEntry) => string;
  /** Sits above the list and scrolls with it. */
  header?: React.ReactElement;
}) {
  const { theme } = useUnistyles();
  const palette = useAtlasPalette();
  const world = loadWorld();
  const { entries, states, isError, refetch } = useAtlas();
  const { refreshing, onRefresh } = usePullRefresh(refetch);
  const [area, onLayout] = useLayoutSize();
  const { selected, focus, select } = selection;

  return (
    <View style={{ flex: 1 }} onLayout={onLayout}>
      {area.width > 0 ? (
        <View style={{ backgroundColor: palette.space }}>
          <AtlasGlobe
            width={area.width}
            height={area.height * MAP_SHARE}
            states={states}
            marks={marks}
            focus={focus}
            selectable={selectable}
            onSelect={select}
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
          ListHeaderComponent={header}
          ListHeaderComponentStyle={header ? { marginBottom: theme.spacing.base } : null}
          ItemSeparatorComponent={() => <View style={{ height: theme.spacing.sm }} />}
          contentContainerStyle={{ padding: theme.spacing.base }}
          renderItem={({ item }) => (
            <CountryListCard
              code={item.code}
              name={item.name}
              caption={captionOf(item)}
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
  );
}
