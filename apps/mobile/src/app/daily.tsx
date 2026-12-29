// The daily puzzle: name today's flag, then find the country on the globe.

import { useMemo } from 'react';
import { Keyboard, Share, View } from 'react-native';
import { router, Stack } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';
import { puzzleShareText, type AtlasEntry } from '@wandolo/shared';
import { viewOfCountry } from '@/atlas/camera';
import { hapticResult } from '@/atlas/haptics';
import { placeOf } from '@/atlas/places';
import { puzzleMarks, puzzleMessage } from '@/atlas/puzzle';
import { useDailyPuzzle } from '@/atlas/use-daily-puzzle';
import { loadWorld } from '@/atlas/world';
import { AtlasPendingScreen } from '@/components/atlas/atlas-pending-screen';
import { AtlasGlobe } from '@/components/atlas/atlas-globe';
import { useAtlasPalette } from '@/components/atlas/use-atlas-palette';
import { Button } from '@/components/button';
import { Flag } from '@/components/flag';
import { CountryFinder } from '@/components/country-finder';
import { KeyboardScroll } from '@/components/keyboard-scroll';
import { PuzzleTries } from '@/components/puzzle/puzzle-tries';
import { ShareCardButton } from '@/components/share/share-card-button';
import { Body, Caption } from '@/components/typography';
import { useLayoutSize } from '@/hooks/useLayoutSize';
import { useAtlas } from '@/query/hooks/useAtlas';
import { puzzleCard } from '@/share/cards';

export default function DailyPuzzleScreen() {
  const { entries, stories, isError, refetch } = useAtlas();
  // The puzzle is picked from the content, so wait for it.
  if (entries.size === 0) {
    return <AtlasPendingScreen title="Daily puzzle" isError={isError} refetch={refetch} />;
  }
  return <Puzzle entries={entries} hasStory={(code) => stories.has(code)} />;
}

function Puzzle({
  entries,
  hasStory,
}: {
  entries: ReadonlyMap<string, AtlasEntry>;
  hasStory: (code: string) => boolean;
}) {
  const { theme } = useUnistyles();
  const palette = useAtlasPalette();
  const [area, onLayout] = useLayoutSize();
  const puzzle = useDailyPuzzle(entries);
  const record = puzzle?.record;
  const stage = puzzle?.stage;
  const world = loadWorld();

  const marks = useMemo(() => (record ? puzzleMarks(record) : {}), [record]);
  // The camera goes to the country only once it is all over.
  const code = record?.code;
  const focus = useMemo(
    () => (stage === 'done' && code ? viewOfCountry(world.countries.get(code)!) : null),
    [stage, code, world],
  );

  if (!puzzle || !record) return null;

  const message = puzzleMessage(record, {
    nameOf: (c) => placeOf(world.countries.get(c)!, entries).name,
    countryOf: (c) => world.countries.get(c)!,
  });

  const guess = (picked: string) => {
    const hit = puzzle.guess(picked);
    if (hit !== null) hapticResult(hit);
  };

  const learnMore = () => {
    const { continent } = entries.get(record.code)!;
    router.push(
      hasStory(record.code)
        ? `/country/${record.code}`
        : `/continent/${continent}?country=${record.code}`,
    );
  };

  // The flag, what to do next and the tries used.
  const question = (
    <View style={{ gap: theme.spacing.base }}>
      <View style={{ alignItems: 'center', gap: theme.spacing.sm }}>
        <Flag code={record.code} url={entries.get(record.code)!.flagUrl} width={144} />
        <Body
          color={palette.text}
          style={{ textAlign: 'center', paddingHorizontal: theme.spacing.base }}
        >
          {message}
        </Body>
      </View>
      <PuzzleTries record={record} />
    </View>
  );

  return (
    <SafeAreaView
      edges={['bottom']}
      style={{
        flex: 1,
        backgroundColor: palette.space,
        paddingVertical: theme.spacing.base,
        gap: theme.spacing.base,
      }}
    >
      <Stack.Screen options={{ headerShown: true, title: 'Daily puzzle' }} />
      {stage === 'flag' ? (
        // It all scrolls, so that the keyboard hides none of the matches.
        <KeyboardScroll contentContainerStyle={{ gap: theme.spacing.base }}>
          {question}
          <View style={{ paddingHorizontal: theme.spacing.base }}>
            <CountryFinder
              entries={entries}
              exclude={record.flag}
              onPick={(picked) => {
                Keyboard.dismiss();
                guess(picked);
              }}
            />
          </View>
        </KeyboardScroll>
      ) : (
        <>
          {question}
          <View style={{ flex: 1 }} onLayout={onLayout}>
            {area.width > 0 ? (
              <AtlasGlobe
                width={area.width}
                height={area.height}
                marks={marks}
                focus={focus}
                // Territories aren't countries, so a tap cannot land on one.
                selectable={(c) => entries.has(c)}
                onSelect={stage === 'map' ? (country) => country && guess(country.code) : undefined}
              />
            ) : null}
          </View>
          {stage === 'done' ? (
            <View style={{ paddingHorizontal: theme.spacing.base, gap: theme.spacing.sm }}>
              <Button
                label="Share result"
                block
                onPress={() =>
                  void Share.share({ message: puzzleShareText(puzzle.date, record) })
                }
              />
              <ShareCardButton
                content={puzzleCard(puzzle.date, record)}
                label="Share a card"
                variant="secondary"
                block
              />
              <Button label="See this country" variant="secondary" block onPress={learnMore} />
              <Caption color={palette.textDim} style={{ textAlign: 'center' }}>
                A new puzzle starts at midnight UTC.
              </Caption>
            </View>
          ) : null}
        </>
      )}
    </SafeAreaView>
  );
}
