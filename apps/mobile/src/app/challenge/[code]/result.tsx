// Challenge result screen — per H-08.
//
// On mount: submits the session via `useSubmitChallenge`. Guarded by a ref
// so re-renders don't re-submit. The result lives in React Query cache so
// the review screen can read it back.

import { Redirect, Stack, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';
import { useQueryClient } from '@tanstack/react-query';
import { formatNumber } from '@wandolo/shared';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Confetti } from '@/components/confetti';
import { ErrorState } from '@/components/error-state';
import { ERROR_STATE_PRESETS } from '@/components/error-state-presets';
import { ResultDots } from '@/components/result-dots';
import { Skeleton } from '@/components/skeleton';
import { StarRating } from '@/components/star-rating';
import { Body, Display1, SerifMd, Title1 } from '@/components/typography';
import {
  readChallengeResultFromCache,
  useSubmitChallenge,
} from '@/query/hooks/useChallengeSession';
import { fireOutcomeTriggers } from '@/auth/signInPromptTriggers';
import { UNANSWERED, sessionElapsedSeconds, useChallengeStore } from '@/stores/challenge';

export default function ChallengeResultScreen() {
  const { theme } = useUnistyles();
  const params = useLocalSearchParams<{ code: string }>();
  const code = decodeURIComponent(params.code ?? '');

  const questions = useChallengeStore((s) => s.questions);
  const answers = useChallengeStore((s) => s.answers);
  const startedAt = useChallengeStore((s) => s.startedAt);
  const clear = useChallengeStore((s) => s.clear);

  const qc = useQueryClient();
  const submit = useSubmitChallenge();
  const firedRef = useRef(false);
  // Cached result survives a back-out-then-forward navigation. If we already
  // have a result for this country, skip the submit on re-mount (prevents
  // double-submission + double-counted XP if a user navigates back from the
  // result screen mid-mutation and then forward again).
  const cachedResult = readChallengeResultFromCache(qc, code);
  const result = submit.data ?? cachedResult;

  useEffect(() => {
    if (firedRef.current) return;
    if (result) return; // already submitted (this session or a prior mount)
    if (questions.length === 0) return;
    firedRef.current = true;
    submit.mutate({
      countryRef: code,
      body: {
        timeSeconds: sessionElapsedSeconds(startedAt),
        // Send the raw pick; an untouched/timed-out question stays UNANSWERED
        // (-1) so the server scores it wrong instead of crediting option 0.
        answers: questions.map((q, i) => ({
          questionId: q.id,
          answer: answers[i] ?? UNANSWERED,
        })),
      },
    });
  }, [code, questions, answers, startedAt, submit, result]);

  // Ambient sign-in prompt — only the level signal is available from a
  // challenge submit response (no streak field). Cooldown deduplicates if
  // the user already saw it via the explore mutation path.
  useEffect(() => {
    if (!result) return;
    fireOutcomeTriggers({ leveledUp: result.leveledUp, newLevel: result.newLevel });
  }, [result]);

  // No active session — the store was cleared on "Done", or this is a stale
  // back-navigation / deep link. Don't dead-end on "session expired": redirect
  // to the country profile, which (via replace) drops this screen from history.
  if (!code || questions.length === 0) {
    return <Redirect href={code ? `/country/${code}` : '/(tabs)/challenge'} />;
  }

  if (!result) {
    if (submit.isError) {
      return (
        <SafeAreaView style={{ flex: 1 }}>
          <Stack.Screen options={{ headerShown: true, title: 'Result' }} />
          <ErrorState
            {...ERROR_STATE_PRESETS.networkError}
            action={{
              label: 'Retry',
              onPress: () => {
                firedRef.current = false;
                submit.reset();
              },
            }}
          />
        </SafeAreaView>
      );
    }
    return (
      <SafeAreaView style={{ flex: 1 }}>
        <Stack.Screen options={{ headerShown: true, title: 'Scoring…' }} />
        <View style={{ padding: theme.spacing.lg, gap: theme.spacing.lg }}>
          <Skeleton width="60%" height={64} />
          <Skeleton width="40%" height={28} />
          <Skeleton width="100%" height={48} />
        </View>
      </SafeAreaView>
    );
  }

  const r = result;
  const isPerfect = r.score === r.totalQuestions;
  const headline = isPerfect ? 'Perfect Score!' : 'Great job!';
  const outcomes = r.results.map((res) => res.correct);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.surface.background }}>
      <Stack.Screen options={{ headerShown: true, title: 'Result' }} />
      <ScrollView contentContainerStyle={{ padding: theme.spacing.lg, gap: theme.spacing.lg }}>
        <View style={{ alignItems: 'center', gap: theme.spacing.xs }}>
          <Display1>
            {r.score}/{r.totalQuestions}
          </Display1>
          <StarRating value={r.stars} size={36} />
          <SerifMd color={theme.colors.content.secondary}>{headline}</SerifMd>
          <Title1 color={theme.colors.feedback.warning.base}>
            +{formatNumber(r.xpEarned)} XP
          </Title1>
          {r.leveledUp ? (
            <Body color={theme.colors.brand.primary}>
              Level up! You&apos;re now level {r.newLevel}.
            </Body>
          ) : null}
        </View>
        <Card padding="base">
          <ResultDots outcomes={outcomes} />
        </Card>
        {r.unlockedAchievements.length > 0 ? (
          <Card padding="base" style={{ gap: theme.spacing.xs }}>
            <Title1>New achievement{r.unlockedAchievements.length === 1 ? '' : 's'}</Title1>
            {r.unlockedAchievements.map((a) => (
              <Body key={a.id} color={theme.colors.content.secondary}>
                • {a.title}
              </Body>
            ))}
          </Card>
        ) : null}
        <View style={{ gap: theme.spacing.sm }}>
          <Button
            label="Review answers"
            block
            onPress={() => router.push(`/challenge/${code}/review`)}
          />
          <Button
            label="Continue exploring"
            variant="secondary"
            block
            onPress={() => {
              clear();
              router.replace(`/country/${code}`);
            }}
          />
        </View>
      </ScrollView>
      {isPerfect ? <Confetti /> : null}
    </SafeAreaView>
  );
}
