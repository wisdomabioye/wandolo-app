// A short round of flags and places. A design prototype: nothing is saved.

import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { router, Stack } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';
import { viewOfCountry } from '@/atlas/camera';
import { CONTINENT_VIEWS } from '@/atlas/continents';
import { hapticResult } from '@/atlas/haptics';
import { placeOf } from '@/atlas/places';
import type { CountryMark } from '@/atlas/types';
import { verdictOf } from '@/atlas/round';
import { useRound } from '@/atlas/use-round';
import { loadWorld } from '@/atlas/world';
import { AnswerCard, type AnswerCardState } from '@/components/answer-card';
import { AtlasGlobe } from '@/components/atlas/atlas-globe';
import { RoundPrompt } from '@/components/atlas/round-prompt';
import { RoundSummary } from '@/components/atlas/round-summary';
import { useAtlasPalette } from '@/components/atlas/use-atlas-palette';
import { Button } from '@/components/button';
import { ResultDots } from '@/components/result-dots';
import { useLayoutSize } from '@/hooks/useLayoutSize';
import { useAtlas } from '@/query/hooks/useAtlas';

export default function AtlasRoundScreen() {
  const { entries } = useAtlas();
  // The round is drawn once, so wait for the content.
  if (entries.size === 0) return null;
  return <Round entries={entries} />;
}

function Round({ entries }: { entries: ReturnType<typeof useAtlas>['entries'] }) {
  const { theme } = useUnistyles();
  const palette = useAtlasPalette();
  const [area, onLayout] = useLayoutSize();
  const world = loadWorld();
  const [codes] = useState(() => [...entries.keys()].filter((c) => world.countries.has(c)));
  const round = useRound(codes);
  const { question, picked, outcomes } = round;
  const answer = question?.code;

  const nameOf = (code: string) => placeOf(world.countries.get(code)!, entries).name;

  const marks = useMemo(() => {
    const result: Record<string, CountryMark> = {};
    if (picked && answer) {
      if (picked !== answer) result[picked] = 'wrong';
      result[answer] = 'correct';
    }
    return result;
  }, [picked, answer]);
  // A question answered on the map opens on the right continent, close enough
  // to tap; once answered, the camera goes to the country.
  const focus = useMemo(() => {
    if (!question) return null;
    const country = world.countries.get(question.code)!;
    if (picked) return viewOfCountry(country);
    if (question.options.length || country.continent === 'Antarctica') return null;
    return CONTINENT_VIEWS[country.continent];
  }, [picked, question, world]);

  const pick = (code: string) => {
    const correct = round.pick(code);
    if (correct !== null) hapticResult(correct);
  };

  const optionState = (code: string): AnswerCardState => {
    if (!picked) return 'default';
    if (code === answer) return 'correct';
    return code === picked ? 'incorrect' : 'default';
  };

  const verdict = question && picked ? verdictOf(question, picked, nameOf) : null;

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
      <Stack.Screen
        options={{
          headerShown: true,
          title: 'Flag & map',
          headerStyle: { backgroundColor: palette.space },
          headerTintColor: palette.text,
          headerShadowVisible: false,
        }}
      />
      {question ? (
        <>
          <ResultDots
            size={20}
            outcomes={Array.from({ length: round.total }, (_, i) => outcomes[i] ?? null)}
          />
          <RoundPrompt
            question={question}
            name={nameOf(question.code)}
            flagUrl={entries.get(question.code)?.flagUrl}
            verdict={verdict}
          />
          {/* Edge to edge, so a zoomed-in map doesn't look boxed in. */}
          <View style={{ flex: 1 }} onLayout={onLayout}>
            {area.width > 0 ? (
              <AtlasGlobe
                key={round.index}
                width={area.width}
                height={area.height}
                marks={marks}
                focus={focus}
                onSelect={
                  question.options.length
                    ? undefined
                    : (country) => country && pick(country.code)
                }
              />
            ) : null}
          </View>
          <View style={{ paddingHorizontal: theme.spacing.base, gap: theme.spacing.sm }}>
            {question.options.map((code) => (
              <AnswerCard
                key={code}
                label={nameOf(code)}
                state={optionState(code)}
                disabled={Boolean(picked)}
                onPress={() => pick(code)}
              />
            ))}
            {/* Always there, so nothing moves when the answer comes in. */}
            <Button label="Next" onPress={round.next} disabled={!picked} block />
          </View>
        </>
      ) : (
        <RoundSummary outcomes={outcomes} onAgain={round.restart} onDone={router.back} />
      )}
    </SafeAreaView>
  );
}
