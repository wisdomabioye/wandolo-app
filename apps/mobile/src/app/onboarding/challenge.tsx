// Onboarding screen 3 (Challenge preview). Per D-08 + `08-ONBOARDING §3 Screen 3`.

import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { Button } from '@/components/button';
import { PagerDots } from '@/components/pager-dots';
import { QuizPreview } from '@/components/quiz-preview';
import { Display2, Body } from '@/components/typography';
import { ONBOARDING_PAGER_COUNT } from '@/onboarding/config';
import { ONBOARDING_SAMPLE_QUESTION } from '@/onboarding/sample';

export default function OnboardingChallengeScreen() {
  const router = useRouter();
  const { theme } = useUnistyles();
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: theme.colors.surface.background }}
    >
      <View style={{ flex: 1, justifyContent: 'space-between', padding: theme.spacing.lg }}>
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <QuizPreview {...ONBOARDING_SAMPLE_QUESTION} />
        </View>
        <View style={{ gap: theme.spacing.base, alignItems: 'center' }}>
          <Display2 style={{ textAlign: 'center' }}>Learn Through Play</Display2>
          <Body
            color={theme.colors.content.secondary}
            style={{ textAlign: 'center', paddingHorizontal: theme.spacing.lg }}
          >
            Quick quizzes on each country — earn XP, build streaks, unlock
            achievements as you go.
          </Body>
        </View>
        <View style={{ gap: theme.spacing.lg, alignItems: 'center' }}>
          <Button label="Continue" block onPress={() => router.push('/onboarding/signin')} />
          <PagerDots count={ONBOARDING_PAGER_COUNT} activeIndex={2} />
        </View>
      </View>
    </SafeAreaView>
  );
}
