// Challenge review screen — per H-09.
//
// Reads the submit response from the React Query cache (no re-submit, no
// re-network). Renders per question: user pick (highlighted correct/wrong),
// the actual correct option, and `question.explanation` when present.
//
// Falls back to an error state if the user landed here without a recent
// submission (e.g., deep link, app restart).

import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';
import { AnswerCard } from '@/components/answer-card';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ErrorState } from '@/components/error-state';
import { ERROR_STATE_PRESETS } from '@/components/error-state-presets';
import { Body, Caption, Title1, Title2 } from '@/components/typography';
import {
  clearChallengeResultFromCache,
  readChallengeResultFromCache,
} from '@/query/hooks/useChallengeSession';
import { useChallengeStore } from '@/stores/challenge';

export default function ChallengeReviewScreen() {
  const { theme } = useUnistyles();
  const params = useLocalSearchParams<{ code: string }>();
  const code = decodeURIComponent(params.code ?? '');
  const qc = useQueryClient();
  const result = readChallengeResultFromCache(qc, code);
  const questions = useChallengeStore((s) => s.questions);
  const answers = useChallengeStore((s) => s.answers);
  const clear = useChallengeStore((s) => s.clear);

  if (!result || questions.length === 0) {
    return (
      <SafeAreaView style={{ flex: 1 }}>
        <Stack.Screen options={{ headerShown: true, title: 'Review' }} />
        <ErrorState
          {...ERROR_STATE_PRESETS.countryNotFound}
          title="No review available"
          description="Take a challenge first to see this screen."
          action={{ label: 'Go back', onPress: () => router.back() }}
        />
      </SafeAreaView>
    );
  }

  // Map questionId → server result for O(1) lookups while we walk the
  // local `questions` array in display order.
  const resultById = new Map(result.results.map((r) => [r.questionId, r]));

  function finish(): void {
    clear();
    clearChallengeResultFromCache(qc, code);
    router.replace(`/country/${code}`);
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.surface.background }}>
      <Stack.Screen options={{ headerShown: true, title: 'Review' }} />
      <ScrollView contentContainerStyle={{ padding: theme.spacing.lg, gap: theme.spacing.lg }}>
        {questions.map((q, i) => {
          const userAnswer = answers[i];
          const correctness = resultById.get(q.id);
          if (!correctness) return null;
          return (
            <Card key={q.id} padding="base" style={{ gap: theme.spacing.sm }}>
              <Caption color={theme.colors.content.tertiary}>
                Question {i + 1} of {questions.length}
              </Caption>
              <Title1>{q.question}</Title1>
              <View style={{ gap: theme.spacing.sm }}>
                {q.options.map((opt, j) => {
                  const isUserPick = userAnswer === j;
                  const isCorrect = correctness.correctAnswer === j;
                  const state = isCorrect
                    ? 'correct'
                    : isUserPick
                      ? 'incorrect'
                      : 'default';
                  return (
                    <AnswerCard
                      key={`${q.id}-${j}`}
                      variant="text"
                      label={opt}
                      state={state}
                      disabled
                    />
                  );
                })}
              </View>
              {q.explanation ? (
                <View style={{ gap: theme.spacing.xs }}>
                  <Title2>Why?</Title2>
                  <Body color={theme.colors.content.secondary}>{q.explanation}</Body>
                </View>
              ) : null}
            </Card>
          );
        })}
        <Button label="Done" block onPress={finish} />
      </ScrollView>
    </SafeAreaView>
  );
}
