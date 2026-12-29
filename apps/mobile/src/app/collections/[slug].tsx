// A collection: its countries lit up on the globe and listed below.

import { useMemo } from 'react';
import { View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';
import { trainerProgress, type AtlasEntry, type Collection } from '@wandolo/shared';
import { viewOfFirst } from '@/atlas/camera';
import { membersOf } from '@/atlas/collections';
import { markAll } from '@/atlas/marks';
import type { CountryMark } from '@/atlas/types';
import { useCountrySelection } from '@/atlas/use-country-selection';
import { loadWorld } from '@/atlas/world';
import { AtlasPendingScreen } from '@/components/atlas/atlas-pending-screen';
import { CountryMapList } from '@/components/atlas/country-map-list';
import { ErrorState } from '@/components/error-state';
import { ERROR_STATE_PRESETS } from '@/components/error-state-presets';
import { Body, Caption } from '@/components/typography';
import { useProgressStore } from '@/progress/store';
import { useAtlas } from '@/query/hooks/useAtlas';

export default function CollectionScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { entries, collections, isError, refetch } = useAtlas();
  // The map opens on the first country, so wait for the content.
  if (entries.size === 0) {
    return <AtlasPendingScreen title="Collection" isError={isError} refetch={refetch} />;
  }
  const collection = collections.find((c) => c.slug === slug);
  if (!collection) {
    return (
      <SafeAreaView style={{ flex: 1 }}>
        <Stack.Screen options={{ title: 'Not found', headerShown: true }} />
        <ErrorState
          {...ERROR_STATE_PRESETS.collectionNotFound}
          action={{ label: 'Go back', onPress: () => router.back() }}
        />
      </SafeAreaView>
    );
  }
  return <Members collection={collection} entries={entries} />;
}

function Members({
  collection,
  entries,
}: {
  collection: Collection;
  entries: ReadonlyMap<string, AtlasEntry>;
}) {
  const { theme } = useUnistyles();
  const world = loadWorld();
  const progress = useProgressStore((s) => s.progress);
  const members = useMemo(
    () => membersOf(collection, entries, world.countries),
    [collection, entries, world],
  );
  const codes = useMemo(() => members.map((m) => m.code), [members]);
  const selection = useCountrySelection(() => viewOfFirst(codes, world.countries));
  // The whole collection stays lit; the picked one stands out.
  const marks = useMemo<Record<string, CountryMark>>(
    () => ({
      ...markAll(codes, 'other'),
      ...selection.marks,
    }),
    [codes, selection.marks],
  );
  const { learned, total } = trainerProgress(progress, codes);

  return (
    <SafeAreaView
      edges={['bottom']}
      style={{ flex: 1, backgroundColor: theme.colors.surface.background }}
    >
      <Stack.Screen options={{ title: collection.title, headerShown: true }} />
      <CountryMapList
        countries={members}
        selection={selection}
        marks={marks}
        selectable={(code) => codes.includes(code)}
        captionOf={(c) => c.continent}
        header={
          <View style={{ gap: theme.spacing.xs }}>
            <Body>{collection.description}</Body>
            <Caption color={theme.colors.content.tertiary}>
              {learned} of {total} learned in the trainer
            </Caption>
          </View>
        }
      />
    </SafeAreaView>
  );
}
