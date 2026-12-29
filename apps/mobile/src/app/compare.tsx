// Two countries side by side: their flags, how big they are and where.

import { useMemo, useState } from 'react';
import { Keyboard, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';
import type { AtlasEntry } from '@wandolo/shared';
import { viewOfBoth } from '@/atlas/camera';
import { sizeVerdict } from '@/atlas/compare';
import { howFar } from '@/atlas/hint';
import type { CountryMark } from '@/atlas/types';
import { loadWorld } from '@/atlas/world';
import { AtlasGlobe } from '@/components/atlas/atlas-globe';
import { useAtlasPalette } from '@/components/atlas/use-atlas-palette';
import { CountrySlot } from '@/components/compare/country-slot';
import { SizeShapes } from '@/components/compare/size-shapes';
import { CountryFinder } from '@/components/country-finder';
import { KeyboardScroll } from '@/components/keyboard-scroll';
import { Body, Caption, Title3 } from '@/components/typography';
import { useLayoutSize } from '@/hooks/useLayoutSize';
import { useAtlas } from '@/query/hooks/useAtlas';

type Pair = [string | null, string | null];

export default function CompareScreen() {
  const { theme } = useUnistyles();
  const { entries } = useAtlas();
  const { a } = useLocalSearchParams<{ a?: string }>();
  const [codes, setCodes] = useState<Pair>([a ?? null, null]);
  const palette = useAtlasPalette();
  const colours = [palette.marks.selected, palette.marks.other] as const;

  const listed = (code: string | null) =>
    code && loadWorld().countries.has(code) ? (entries.get(code) ?? null) : null;
  const pair = [listed(codes[0]), listed(codes[1])] as const;
  const empty = pair[0] === null ? 0 : pair[1] === null ? 1 : null;

  const set = (slot: number, code: string | null) =>
    setCodes((prev) => (slot === 0 ? [code, prev[1]] : [prev[0], code]));

  return (
    <SafeAreaView
      edges={['bottom']}
      style={{ flex: 1, backgroundColor: theme.colors.surface.background }}
    >
      <Stack.Screen options={{ title: 'Compare', headerShown: true }} />
      <KeyboardScroll
        contentContainerStyle={{ padding: theme.spacing.base, gap: theme.spacing.base }}
      >
        <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
          {([0, 1] as const).map((slot) => (
            <CountrySlot
              key={slot}
              entry={pair[slot]}
              colour={colours[slot]}
              onPress={() => set(slot, null)}
            />
          ))}
        </View>
        {empty !== null ? (
          <CountryFinder
            // A new box for each slot, ready to type in.
            key={empty}
            entries={entries}
            exclude={codes.filter((c): c is string => c !== null)}
            autoFocus
            onPick={(code) => {
              Keyboard.dismiss();
              set(empty, code);
            }}
          />
        ) : (
          <Comparison first={pair[0]!} second={pair[1]!} colours={colours} />
        )}
      </KeyboardScroll>
    </SafeAreaView>
  );
}

function Comparison({
  first,
  second,
  colours,
}: {
  first: AtlasEntry;
  second: AtlasEntry;
  colours: readonly [string, string];
}) {
  const { theme } = useUnistyles();
  const [{ width }, onLayout] = useLayoutSize();
  const world = loadWorld();
  const codes = useMemo(() => [first.code, second.code] as const, [first.code, second.code]);
  const [one, two] = [world.countries.get(codes[0])!, world.countries.get(codes[1])!];
  const marks = useMemo<Record<string, CountryMark>>(
    () => ({ [codes[0]]: 'selected', [codes[1]]: 'other' }),
    [codes],
  );
  const focus = useMemo(() => viewOfBoth(one, two), [one, two]);

  return (
    <View style={{ gap: theme.spacing.base }} onLayout={onLayout}>
      <Title3 style={{ textAlign: 'center' }}>
        {sizeVerdict(first, second) ?? 'Sizes are not in this content yet.'}
      </Title3>
      <SizeShapes codes={codes} colours={colours} />
      <Caption color={theme.colors.content.tertiary} style={{ textAlign: 'center' }}>
        Drawn at the same scale, without far-off territories.
      </Caption>
      <Body style={{ textAlign: 'center' }}>
        Their middles are {howFar(one.center, two.center)} apart.
      </Body>
      {width > 0 ? (
        <View style={{ borderRadius: theme.radius.card, overflow: 'hidden' }}>
          <AtlasGlobe width={width} height={width} marks={marks} focus={focus} inScroll />
        </View>
      ) : null}
    </View>
  );
}
