// Challenge review screen — per H-09.
//
// Reads the submit response from the React Query cache (no re-submit, no
// re-network). Renders per question: user pick (highlighted correct/wrong),
// the actual correct option, and `question.explanation` when present.
//
// Falls back to an error state if the user landed here without a recent
// submission (e.g., deep link, app restart).

import { isPracticeSession } from '@wandolo/shared';
import { Redirect, Stack, router, useLocalSearchParams } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';
import { Image } from 'expo-image';
import { QuestionOptions } from '@/components/question-options';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Body, Caption, Title1, Title2 } from '@/components/typography';
import {
  clearChallengeResultFromCache,
  readChallengeResultFromCache,
} from '@/query/hooks/useChallengeSession';
import { useChallengeStore, UNANSWERED } from '@/stores/challenge';

export default function ChallengeReviewScreen() {
  const { theme } = useUnistyles();
  const params = useLocalSearchParams<{ code: string }>();
  const code = decodeURIComponent(params.code ?? '');
  const qc = useQueryClient();
  const result = readChallengeResultFromCache(qc, code);
  const questions = useChallengeStore((s) => s.questions);
  const answers = useChallengeStore((s) => s.answers);
  const clear = useChallengeStore((s) => s.clear);
  const home = isPracticeSession(code) ? '/(tabs)/challenge' : (`/country/${code}` as const);

  // Cleared after "Done", or a stale back-navigation / deep link. Redirect to
  // the country profile (replace) instead of dead-ending — keeps the review off
  // the back stack once the session is over.
  if (!result || questions.length === 0) {
    return <Redirect href={code ? home : '/(tabs)/challenge'} />;
  }

  // Map questionId → scored result for O(1) lookups while we walk the
  // local `questions` array in display order.
  const resultById = new Map(result.results.map((r) => [r.questionId, r]));

  // Defensive: a cached result whose question ids don't match this session's
  // questions is stale (a different challenge) — it would render an empty review
  // (every row nulls out) leaving just the Done button. Redirect instead.
  if (!questions.some((q) => resultById.has(q.id))) {
    return <Redirect href={code ? home : '/(tabs)/challenge'} />;
  }

  function finish(): void {
    clear();
    clearChallengeResultFromCache(qc, code);
    router.replace(home);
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
              {/* image_identify prompt is a flag — show it, not just the text. */}
              {q.type === 'image_identify' && q.imageUrl ? (
                <Image
                  source={{ uri: q.imageUrl }}
                  style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: theme.radius.card }}
                  contentFit="contain"
                  accessibilityIgnoresInvertColors
                />
              ) : null}
              <QuestionOptions
                question={q}
                selectedAnswer={userAnswer ?? UNANSWERED}
                correctAnswer={correctness.correctAnswer}
                locked
                onSelect={() => {}}
              />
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
