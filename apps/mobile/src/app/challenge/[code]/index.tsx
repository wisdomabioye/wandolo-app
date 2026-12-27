// Challenge intro screen — per H-03.
//
// Title (country, topic or review) + level picker + "5 Questions · 60 Seconds"
// + bullet list + Start.
// Start triggers `useStartChallenge` (fresh questions every press), seeds
// the local Zustand session, then navigates to the question screen.

import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';
import {
  CHALLENGE_QUESTION_COUNT,
  CHALLENGE_TIME_LIMIT_SECONDS,
  UNLOCK_SCORE,
  isPracticeSession,
  type ChallengeLevel,
} from '@wandolo/shared';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Chip } from '@/components/chip';
import { ErrorState } from '@/components/error-state';
import { ERROR_STATE_PRESETS } from '@/components/error-state-presets';
import { BulletList } from '@/components/bullet-list';
import { Body, Display3, SerifMd, Title1 } from '@/components/typography';
import {
  clearChallengeResultFromCache,
  useSessionInfo,
  useStartChallenge,
} from '@/query/hooks/useChallengeSession';
import { useChallengeStore } from '@/stores/challenge';

const BULLETS: readonly string[] = [
  'Earn XP for every answer',
  'Perfect score = bonus XP + achievement',
  'Tap to choose — no second guesses',
];

const PRACTICE_BULLETS: readonly string[] = [
  'Earn XP for questions you get right when they are due',
  'Missed questions come back for review',
  'Tap to choose — no second guesses',
];

export default function ChallengeIntroScreen() {
  const { theme } = useUnistyles();
  const params = useLocalSearchParams<{ code: string }>();
  const code = decodeURIComponent(params.code ?? '');
  const startChallenge = useStartChallenge();
  const startSession = useChallengeStore((s) => s.start);
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const info = useSessionInfo(code).data;
  const [level, setLevel] = useState<ChallengeLevel>('standard');
  const practice = isPracticeSession(code);
  const locked = info?.levels.find((l) => !l.unlocked);

  function handleStart(): void {
    setError(null);
    startChallenge.mutate(
      { countryRef: code, level },
      {
        onSuccess: (data) => {
          // Drop any cached result from a PRIOR challenge on this country —
          // otherwise the result screen reuses it and skips submitting the new
          // session (e.g. a previous 5/5 shown after a timed-out re-attempt).
          clearChallengeResultFromCache(qc, code);
          startSession({
            countryRef: code,
            countryName: data.countryName,
            level,
            questions: data.questions,
          });
          router.replace(`/challenge/${code}/question?index=0`);
        },
        onError: (err) => {
          setError(err instanceof Error ? err.message : 'Could not start challenge.');
        },
      },
    );
  }

  if (!code) {
    return (
      <SafeAreaView style={{ flex: 1 }}>
        <Stack.Screen options={{ headerShown: true, title: 'Challenge' }} />
        <ErrorState
          {...ERROR_STATE_PRESETS.countryNotFound}
          action={{ label: 'Go back', onPress: () => router.back() }}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.surface.background }}>
      <Stack.Screen options={{ headerShown: true, title: 'Challenge', headerBackTitle: 'Back' }} />
      <ScrollView
        contentContainerStyle={{
          padding: theme.spacing.lg,
          gap: theme.spacing.lg,
          flexGrow: 1,
        }}
      >
        <View style={{ gap: theme.spacing.sm }}>
          <Display3>Challenge</Display3>
          <SerifMd color={theme.colors.content.secondary}>
            {info?.title ?? code}
          </SerifMd>
          {info?.mastery ? (
            <Body color={theme.colors.content.tertiary}>
              You know {info.mastery.known} of {info.mastery.total} questions.
            </Body>
          ) : null}
        </View>
        {info && info.levels.length > 1 ? (
          <View style={{ gap: theme.spacing.sm }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
              {info.levels.map((l) => (
                <Chip
                  key={l.level}
                  label={l.unlocked ? l.title : `${l.title} 🔒`}
                  selected={l.level === level}
                  disabled={!l.unlocked}
                  onPress={() => setLevel(l.level)}
                />
              ))}
            </View>
            {locked ? (
              <Body color={theme.colors.content.tertiary}>
                Score {UNLOCK_SCORE} out of {CHALLENGE_QUESTION_COUNT} to unlock {locked.title}.
              </Body>
            ) : null}
          </View>
        ) : null}
        <Card padding="base" style={{ gap: theme.spacing.sm }}>
          <Title1>
            {practice ? 'Up to ' : ''}
            {CHALLENGE_QUESTION_COUNT} Questions · {CHALLENGE_TIME_LIMIT_SECONDS} Seconds
          </Title1>
          <BulletList items={practice ? PRACTICE_BULLETS : BULLETS} />
        </Card>
        {error ? (
          <Body color={theme.colors.feedback.danger.base}>{error}</Body>
        ) : null}
        <View style={{ flex: 1 }} />
        <Button
          label="Start"
          block
          loading={startChallenge.isPending}
          onPress={handleStart}
        />
      </ScrollView>
    </SafeAreaView>
  );
}
