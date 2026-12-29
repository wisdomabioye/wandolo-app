// The player's own map: where they have been, where they want to go and what
// is in their journal, on the globe.

import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { Stack } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';
import { countOf, placeCodes, type AtlasEntry } from '@wandolo/shared';
import { viewOfFirst } from '@/atlas/camera';
import { markAll } from '@/atlas/marks';
import type { CountryMark } from '@/atlas/types';
import { useCountrySelection } from '@/atlas/use-country-selection';
import { loadWorld } from '@/atlas/world';
import { worldShare } from '@/atlas/world-share';
import { AtlasPendingScreen } from '@/components/atlas/atlas-pending-screen';
import { CountryMapList } from '@/components/atlas/country-map-list';
import { PLACE_LABELS } from '@/components/atlas/place-chips';
import { SegmentedControl } from '@/components/segmented-control';
import { ShareCardButton } from '@/components/share/share-card-button';
import { Body, Caption } from '@/components/typography';
import { useProgressStore } from '@/progress/store';
import { useAtlas } from '@/query/hooks/useAtlas';
import { useJournalCodes } from '@/query/hooks/useJournal';
import { mapCard } from '@/share/cards';

type Layer = 'been' | 'wanted' | 'journal';

/** Each layer's tab, the colour of its countries and what to do while empty. */
const LAYERS: Record<Layer, { label: string; mark: CountryMark; hint: string }> = {
  been: {
    label: PLACE_LABELS.been,
    mark: 'been',
    hint: `Tap a country on the globe and mark it “${PLACE_LABELS.been}”.`,
  },
  wanted: {
    label: PLACE_LABELS.wanted,
    mark: 'wanted',
    hint: `Tap a country on the globe and mark it “${PLACE_LABELS.wanted}”.`,
  },
  journal: {
    label: 'Journal',
    mark: 'other',
    hint: 'Save a country with the heart on its page.',
  },
};
const TABS = (Object.keys(LAYERS) as Layer[]).map((value) => ({
  value,
  label: LAYERS[value].label,
}));
/** Learning is left unpainted here, so that the marks stand out. */
const PLAIN = {};

export default function MyMapScreen() {
  const { entries, isError, refetch } = useAtlas();
  // The map opens on a marked country, so wait for the content.
  if (entries.size === 0) {
    return <AtlasPendingScreen title="My map" isError={isError} refetch={refetch} />;
  }
  return <MyMap entries={entries} />;
}

function MyMap({ entries }: { entries: ReadonlyMap<string, AtlasEntry> }) {
  const { theme } = useUnistyles();
  const world = loadWorld();
  const progress = useProgressStore((s) => s.progress);
  const { data: journal } = useJournalCodes();
  const [layer, setLayer] = useState<Layer>('been');

  const lists = useMemo<Record<Layer, string[]>>(
    () => ({
      been: placeCodes(progress, 'been'),
      wanted: placeCodes(progress, 'wanted'),
      journal: journal ?? [],
    }),
    [progress, journal],
  );
  const codes = lists[layer];
  const countries = codes.flatMap((code) => entries.get(code) ?? []);
  const selection = useCountrySelection(() => viewOfFirst(codes, world.countries));
  const marks = useMemo<Record<string, CountryMark>>(
    () => ({
      ...markAll(codes, LAYERS[layer].mark),
      ...selection.marks,
    }),
    [codes, layer, selection.marks],
  );
  const share = worldShare(codes, entries);
  const { been, wanted } = lists;
  const showLayer = (next: Layer) => {
    setLayer(next);
    selection.lookAt(viewOfFirst(lists[next], world.countries));
  };

  return (
    <SafeAreaView
      edges={['bottom']}
      style={{ flex: 1, backgroundColor: theme.colors.surface.background }}
    >
      <Stack.Screen options={{ title: 'My map', headerShown: true }} />
      <CountryMapList
        countries={countries}
        selection={selection}
        marks={marks}
        states={PLAIN}
        selectable={(code) => entries.has(code)}
        captionOf={(c) => c.continent}
        header={
          <View style={{ gap: theme.spacing.sm }}>
            <SegmentedControl options={TABS} value={layer} onChange={showLayer} />
            <Body style={{ textAlign: 'center' }}>
              {share.countries} of {entries.size} countries · {share.percent}% of the world
            </Body>
            <Caption color={theme.colors.content.tertiary} style={{ textAlign: 'center' }}>
              {share.countries === 0
                ? LAYERS[layer].hint
                : `${countOf(share.continents, 'continent')} · tap a country for more`}
            </Caption>
            {been.length + wanted.length > 0 ? (
              <ShareCardButton
                content={mapCard({ been, wanted, percent: worldShare(been, entries).percent })}
                label="Share my map"
                variant="secondary"
                block
              />
            ) : null}
          </View>
        }
      />
    </SafeAreaView>
  );
}
