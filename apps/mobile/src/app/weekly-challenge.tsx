// Weekly challenge screen (Phase W). One shared rotating quiz; answer all 10
// and submit once per week. Shows the completed state (stars + score) after.

import { Stack } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';
import { UNANSWERED_ANSWER } from '@wandolo/shared';
import { AppImage } from '@/components/app-image';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ErrorState } from '@/components/error-state';
import { ERROR_STATE_PRESETS } from '@/components/error-state-presets';
import { QuestionOptions } from '@/components/question-options';
import { ShareCardButton } from '@/components/share/share-card-button';
import { Skeleton } from '@/components/skeleton';
import { StarRating } from '@/components/star-rating';
import { Body, Caption, Title2, Title3 } from '@/components/typography';
import { useSubmitWeeklyChallenge, useWeeklyChallenge } from '@/query/hooks/useWeeklyChallenge';
import { quizCard } from '@/share/cards';

export default function WeeklyChallengeScreen(): React.ReactElement {
  const { theme } = useUnistyles();
  const { data, isLoading, isError, refetch } = useWeeklyChallenge();
  const submit = useSubmitWeeklyChallenge();
  const [answers, setAnswers] = useState<Record<string, number>>({});

  function select(questionId: string, choice: number): void {
    setAnswers((prev) => ({ ...prev, [questionId]: choice }));
  }

  async function onSubmit(): Promise<void> {
    if (!data) return;
    await submit.mutateAsync({
      answers: data.questions.map((q) => ({
        questionId: q.id,
        answer: answers[q.id] ?? UNANSWERED_ANSWER,
      })),
    });
  }

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: theme.colors.surface.background }}
      edges={['top']}
    >
      <Stack.Screen options={{ headerShown: true, title: 'Weekly Challenge' }} />

      {isLoading ? (
        <View style={{ padding: theme.spacing.base, gap: theme.spacing.sm }}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} width="100%" height={72} borderRadius={theme.radius.card} />
          ))}
        </View>
      ) : isError || !data ? (
        <ErrorState
          {...ERROR_STATE_PRESETS.loadFailed}
          action={{ label: 'Retry', onPress: () => void refetch() }}
        />
      ) : data.result ? (
        <View style={{ padding: theme.spacing.base, gap: theme.spacing.base, alignItems: 'center' }}>
          <Title2>This week&apos;s challenge — done!</Title2>
          <StarRating value={data.result.stars} size={36} />
          <Body>
            You scored {data.result.score}/{data.result.totalQuestions}
          </Body>
          <ShareCardButton
            content={quizCard({
              title: data.title,
              score: data.result.score,
              total: data.result.totalQuestions,
            })}
            label="Share a card"
            variant="secondary"
            style={{ alignSelf: 'center' }}
          />
          <Caption>Come back next week for a fresh set.</Caption>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: theme.spacing.base, gap: theme.spacing.base }}>
          <Title2>{data.title}</Title2>
          <Caption>{data.questions.length} questions · once per week · earn XP</Caption>
          {data.questions.map((q, idx) => (
            <Card key={q.id} style={{ gap: theme.spacing.sm }}>
              <Title3>
                {idx + 1}. {q.question}
              </Title3>
              {q.type === 'image_identify' && q.imageUrl ? (
                <AppImage
                  source={{ uri: q.imageUrl }}
                  style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: theme.radius.card }}
                />
              ) : null}
              <QuestionOptions
                question={q}
                selectedAnswer={answers[q.id] ?? UNANSWERED_ANSWER}
                onSelect={(c) => select(q.id, c)}
              />
            </Card>
          ))}
          <Button
            label="Submit"
            onPress={() => void onSubmit()}
            loading={submit.isPending}
            disabled={Object.keys(answers).length === 0}
          />
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
