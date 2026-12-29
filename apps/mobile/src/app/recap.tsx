// "Your geography": what the player did with the world in one year.

import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { router, Stack } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';
import {
  countOf,
  placeCodes,
  recapYears,
  trainerProgress,
  yearRecap,
  type AtlasEntry,
  type YearRecap,
} from '@wandolo/shared';
import { viewOfFirst } from '@/atlas/camera';
import { markAll } from '@/atlas/marks';
import { loadWorld } from '@/atlas/world';
import { worldShare } from '@/atlas/world-share';
import { AtlasGlobe } from '@/components/atlas/atlas-globe';
import { Card } from '@/components/card';
import { Chip } from '@/components/chip';
import { Section } from '@/components/section';
import { ShareCardButton } from '@/components/share/share-card-button';
import { StatRow } from '@/components/stat-row';
import { Body, Title3 } from '@/components/typography';
import { useLayoutSize } from '@/hooks/useLayoutSize';
import { useProgressStore } from '@/progress/store';
import { useAtlas } from '@/query/hooks/useAtlas';
import { yearCard } from '@/share/cards';

export default function RecapScreen() {
  const { theme } = useUnistyles();
  const { entries } = useAtlas();
  const progress = useProgressStore((s) => s.progress);
  const years = useMemo(() => recapYears(progress), [progress]);
  const [picked, setPicked] = useState<number | null>(null);
  const year = picked ?? years[0] ?? new Date().getFullYear();
  const recap = useMemo(
    () => yearRecap(progress, year, (code) => entries.has(code)),
    [progress, year, entries],
  );

  return (
    <SafeAreaView
      edges={['bottom']}
      style={{ flex: 1, backgroundColor: theme.colors.surface.background }}
    >
      <Stack.Screen options={{ title: 'Your year', headerShown: true }} />
      <ScrollView contentContainerStyle={{ padding: theme.spacing.base, gap: theme.spacing.lg }}>
        {years.length > 1 ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
            {years.map((y) => (
              <Chip key={y} label={String(y)} selected={y === year} onPress={() => setPicked(y)} />
            ))}
          </View>
        ) : null}
        {entries.size === 0 ? null : years.length === 0 ? (
          <Body style={{ textAlign: 'center' }}>
            Nothing to look back on yet. Explore a country, play a quiz or mark where you’ve been.
          </Body>
        ) : (
          <>
            <Year year={year} recap={recap} entries={entries} />
            <SoFar entries={entries} />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Year({
  year,
  recap,
  entries,
}: {
  year: number;
  recap: YearRecap;
  entries: ReadonlyMap<string, AtlasEntry>;
}) {
  const { theme } = useUnistyles();
  const [{ width }, onLayout] = useLayoutSize();
  const { stories } = useAtlas();
  const share = worldShare(recap.countries, entries);
  const marks = useMemo(() => markAll(recap.countries, 'selected'), [recap.countries]);
  const focus = useMemo(
    () => viewOfFirst(recap.countries, loadWorld().countries),
    [recap.countries],
  );
  const favourite = recap.favourite ? entries.get(recap.favourite) : null;

  return (
    <View style={{ gap: theme.spacing.lg }} onLayout={onLayout}>
      <Title3 style={{ textAlign: 'center' }}>
        In {year} you met {countOf(share.countries, 'country', 'countries')}.
      </Title3>
      {width > 0 && share.countries > 0 ? (
        <View style={{ borderRadius: theme.radius.card, overflow: 'hidden' }}>
          <AtlasGlobe
            width={width}
            height={width}
            marks={marks}
            focus={focus}
            onSelect={(country) => {
              // Those with a story open; the others have no page.
              if (country) router.push(`/country/${country.code}`);
            }}
            selectable={(code) => code in marks && stories.has(code)}
            inScroll
          />
        </View>
      ) : null}
      {share.topContinent ? (
        <Body style={{ textAlign: 'center' }}>Top continent: {share.topContinent}.</Body>
      ) : null}
      {favourite ? (
        <Body style={{ textAlign: 'center' }}>You played {favourite.name} most.</Body>
      ) : null}
      <Figures
        rows={[
          [
            ['Quizzes', recap.quizzes],
            ['Right answers', recap.asked ? `${Math.round((recap.correct / recap.asked) * 100)}%` : '—'],
            ['Badges', recap.badges],
          ],
          [
            ['Puzzles', recap.puzzlesPlayed],
            ['Solved', recap.puzzlesSolved],
          ],
          [
            ['Marked “Been”', recap.places.been],
            ['Marked “Want to go”', recap.places.wanted],
          ],
        ]}
      />
      {share.countries > 0 ? (
        <ShareCardButton content={yearCard(year, recap)} label="Share your year" block />
      ) : null}
    </View>
  );
}

/** The trainer and the map as they stand, which no single year can claim. */
function SoFar({ entries }: { entries: ReadonlyMap<string, AtlasEntry> }) {
  const progress = useProgressStore((s) => s.progress);
  const { learned, total } = trainerProgress(progress, [...entries.keys()]);
  const been = worldShare(placeCodes(progress, 'been'), entries);
  return (
    <Section title="So far, all years">
      <Figures
        rows={[
          [
            ['Learned in the trainer', `${learned} of ${total}`],
            ['Been to', `${been.percent}%`],
          ],
        ]}
      />
    </Section>
  );
}

function Figures({ rows }: { rows: [label: string, value: string | number][][] }) {
  const { theme } = useUnistyles();
  return (
    <Card padding="base" style={{ gap: theme.spacing.base }}>
      {rows.map((row) => (
        <View
          key={row[0]![0]}
          style={{ flexDirection: 'row', alignItems: 'flex-start', gap: theme.spacing.sm }}
        >
          {row.map(([label, value]) => (
            <StatRow key={label} label={label} value={String(value)} />
          ))}
        </View>
      ))}
    </Card>
  );
}
