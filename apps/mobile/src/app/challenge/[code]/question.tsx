// Challenge question screen — H-04 + H-05 + H-07.
//
// One screen handles all 4 V1 question types via `AnswerCard`. Reads the
// session from Zustand (seeded by the intro screen). Records the user's
// pick locally; correctness is revealed on the result screen (server holds
// `correctIndex`, by design).
//
// Inline feedback today shows ONLY the "selected" state then auto-advances
// after a short pause. Real correct/incorrect coloring requires either a
// per-answer server check (over-engineered for V1) or embedding correctIndex
// in the GET response (explicitly forbidden by H-01 spec). Result + review
// screens deliver the full feedback.

import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Image } from 'expo-image';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';
import * as Haptics from 'expo-haptics';
import { CHALLENGE_QUESTION_COUNT } from '@wandolo/shared';
import { AnswerCard } from '@/components/answer-card';
import { ChallengeTimer } from '@/components/challenge-timer';
import { ErrorState } from '@/components/error-state';
import { ERROR_STATE_PRESETS } from '@/components/error-state-presets';
import { Caption, Title1 } from '@/components/typography';
import { useChallengeStore, UNANSWERED } from '@/stores/challenge';

/** Pause after a tap before auto-advancing (ms). H-07 calls for ~1s. */
const FEEDBACK_LOCK_MS = 900;

export default function ChallengeQuestionScreen() {
  const { theme } = useUnistyles();
  const params = useLocalSearchParams<{ code: string; index?: string }>();
  const code = decodeURIComponent(params.code ?? '');
  const indexRaw = Number(params.index ?? '0');
  const index = Number.isFinite(indexRaw) && indexRaw >= 0 ? Math.floor(indexRaw) : 0;

  const questions = useChallengeStore((s) => s.questions);
  const answers = useChallengeStore((s) => s.answers);
  const startedAt = useChallengeStore((s) => s.startedAt);
  const answerQuestion = useChallengeStore((s) => s.answerQuestion);
  const markStarted = useChallengeStore((s) => s.markStarted);

  const [locked, setLocked] = useState(false);
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    markStarted();
    return () => {
      if (advanceTimer.current) clearTimeout(advanceTimer.current);
    };
  }, [markStarted]);

  const question = questions[index];
  const total = questions.length;
  const isLast = index === total - 1;

  const goNext = useCallback(() => {
    setLocked(false);
    if (isLast) {
      router.replace(`/challenge/${code}/result`);
    } else {
      router.replace(`/challenge/${code}/question?index=${index + 1}`);
    }
  }, [code, index, isLast]);

  const handleTimerExpire = useCallback(() => {
    // Skip remaining feedback locks and jump straight to result —
    // the result screen submits whatever's in the store.
    router.replace(`/challenge/${code}/result`);
  }, [code]);

  const handleSelect = useCallback(
    (chosen: number) => {
      if (locked) return;
      setLocked(true);
      answerQuestion(index, chosen);
      // Light haptic — same for any selection; correct/wrong feedback lands
      // on the result + review screens (see file header).
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      advanceTimer.current = setTimeout(goNext, FEEDBACK_LOCK_MS);
    },
    [answerQuestion, goNext, index, locked],
  );

  if (!code || questions.length === 0) {
    return (
      <SafeAreaView style={{ flex: 1 }}>
        <Stack.Screen options={{ headerShown: true, title: 'Challenge' }} />
        <ErrorState
          {...ERROR_STATE_PRESETS.countryNotFound}
          title="Challenge expired"
          description="Start a new challenge from the country profile."
          action={{ label: 'Go back', onPress: () => router.back() }}
        />
      </SafeAreaView>
    );
  }
  if (!question) {
    return (
      <SafeAreaView style={{ flex: 1 }}>
        <Stack.Screen options={{ headerShown: true, title: 'Challenge' }} />
        <ErrorState
          {...ERROR_STATE_PRESETS.serverError}
          action={{ label: 'Go back', onPress: () => router.back() }}
        />
      </SafeAreaView>
    );
  }

  const selectedAnswer = answers[index] ?? UNANSWERED;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.surface.background }}>
      <Stack.Screen options={{ headerShown: true, title: 'Challenge' }} />
      <ScrollView
        contentContainerStyle={{
          padding: theme.spacing.lg,
          gap: theme.spacing.lg,
          flexGrow: 1,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: theme.spacing.sm,
          }}
        >
          <Caption color={theme.colors.content.tertiary}>
            Question {index + 1} of {Math.max(total, CHALLENGE_QUESTION_COUNT)}
          </Caption>
          {startedAt !== null ? (
            <View style={{ minWidth: 96 }}>
              <ChallengeTimer startedAt={startedAt} onExpire={handleTimerExpire} />
            </View>
          ) : null}
        </View>
        <Title1>{question.question}</Title1>

        {question.type === 'image_identify' && question.imageUrl ? (
          <Image
            source={{ uri: question.imageUrl }}
            style={{
              width: '100%',
              aspectRatio: 16 / 9,
              borderRadius: theme.radius.card,
            }}
            contentFit="cover"
            accessibilityIgnoresInvertColors
          />
        ) : null}

        <AnswerOptions
          question={question}
          selectedAnswer={selectedAnswer}
          locked={locked}
          onSelect={handleSelect}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

interface AnswerOptionsProps {
  question: NonNullable<ReturnType<typeof useChallengeStore.getState>['questions'][number]>;
  selectedAnswer: number;
  locked: boolean;
  onSelect: (chosen: number) => void;
}

function AnswerOptions({ question, selectedAnswer, locked, onSelect }: AnswerOptionsProps) {
  const { theme } = useUnistyles();
  const isGrid = question.type === 'flag_match';

  if (isGrid) {
    return (
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          gap: theme.spacing.sm,
        }}
      >
        {question.options.map((opt, i) => (
          <View key={`${question.id}-${i}`} style={{ width: '48%' }}>
            <AnswerCard
              variant="image"
              label={opt}
              imageUrl={opt}
              state={selectedAnswer === i ? 'selected' : 'default'}
              disabled={locked}
              onPress={() => onSelect(i)}
            />
          </View>
        ))}
      </View>
    );
  }

  return (
    <View style={{ gap: theme.spacing.sm }}>
      {question.options.map((opt, i) => (
        <AnswerCard
          key={`${question.id}-${i}`}
          variant="text"
          label={opt}
          state={selectedAnswer === i ? 'selected' : 'default'}
          disabled={locked}
          onPress={() => onSelect(i)}
        />
      ))}
    </View>
  );
}
