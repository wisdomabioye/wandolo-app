// Onboarding 3 — the challenges.

import { router } from 'expo-router';
import { OnboardingPage } from '@/components/onboarding-page';
import { QuizPreview } from '@/components/quiz-preview';
import { ONBOARDING_SAMPLE_QUESTION } from '@/onboarding/sample';

export default function OnboardingChallengeScreen() {
  return (
    <OnboardingPage
      step={2}
      title="Learn Through Play"
      body="Quick quizzes on each country — earn XP, build streaks, unlock achievements as you go."
      action={{ label: 'Continue', onPress: () => router.push('/onboarding/start') }}
    >
      <QuizPreview {...ONBOARDING_SAMPLE_QUESTION} />
    </OnboardingPage>
  );
}
