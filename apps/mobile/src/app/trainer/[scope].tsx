// One trainer round: ten flags and places, from a continent or the whole world.

import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { isRightAnswer, type TrainerCountry } from '@wandolo/shared';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';
import { viewOfCountry } from '@/atlas/camera';
import { continentView } from '@/atlas/continents';
import { hapticResult } from '@/atlas/haptics';
import { placeOf } from '@/atlas/places';
import { poolOf, scopeOf, scopeTitle, type TrainerScope } from '@/atlas/scope';
import { answerMarks, verdictOf } from '@/atlas/round';
import { useTrainerRound } from '@/atlas/use-trainer-round';
import { loadWorld } from '@/atlas/world';
import { AnswerCard, type AnswerCardState } from '@/components/answer-card';
import { AtlasPendingScreen } from '@/components/atlas/atlas-pending-screen';
import { AtlasGlobe } from '@/components/atlas/atlas-globe';
import { RoundPrompt } from '@/components/atlas/round-prompt';
import { RoundSummary } from '@/components/atlas/round-summary';
import { useAtlasPalette } from '@/components/atlas/use-atlas-palette';
import { Button } from '@/components/button';
import { ResultDots } from '@/components/result-dots';
import { useLayoutSize } from '@/hooks/useLayoutSize';
import { useAtlas } from '@/query/hooks/useAtlas';

export default function TrainerRoundScreen() {
  const { entries, isError, refetch } = useAtlas();
  const params = useLocalSearchParams<{ scope: string }>();
  const scope = scopeOf(params.scope);
  // The round is drawn once, so wait for the content.
  if (entries.size === 0) {
    return <AtlasPendingScreen title={scopeTitle(scope)} isError={isError} refetch={refetch} />;
  }
  return <Round entries={entries} scope={scope} />;
}

function Round({
  entries,
  scope,
}: {
  entries: ReturnType<typeof useAtlas>['entries'];
  scope: TrainerScope;
}) {
  const { theme } = useUnistyles();
  const palette = useAtlasPalette();
  const [area, onLayout] = useLayoutSize();
  const world = loadWorld();
  const [pool] = useState<TrainerCountry[]>(() => poolOf(entries, scope, world.countries));
  const round = useTrainerRound(pool);
  const { question, picked, outcomes } = round;
  const answer = question?.code;

  const nameOf = (code: string) => placeOf(world.countries.get(code)!, entries).name;

  const right = question && picked ? isRightAnswer(question.kind, question.code, picked) : false;
  const marks = useMemo(
    () => answerMarks(picked, picked ? answer : undefined, right),
    [picked, answer, right],
  );
  // In a continent round a map question opens on the continent. In a world
  // round finding the continent is part of the question. Once answered, the
  // camera goes to the country.
  const focus = useMemo(() => {
    if (!question) return null;
    const country = world.countries.get(question.code)!;
    // A right pick stays where it was made, even when it is the flag's twin.
    if (picked) return viewOfCountry(right ? world.countries.get(picked)! : country);
    if (question.options.length || scope === 'world') return null;
    return continentView(scope);
  }, [picked, question, right, scope, world]);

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
          title: scopeTitle(scope),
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
                // Territories aren't countries, so a tap cannot land on one.
                selectable={(code) => entries.has(code)}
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
        <RoundSummary
          outcomes={outcomes}
          xpEarned={round.xpEarned}
          onAgain={round.restart}
          onDone={router.back}
        />
      )}
    </SafeAreaView>
  );
}
