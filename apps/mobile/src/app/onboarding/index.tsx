// Onboarding 1 — welcome.

import { router } from 'expo-router';
import { OnboardingGlobe } from '@/components/onboarding-globe';
import { OnboardingPage } from '@/components/onboarding-page';

export default function OnboardingWelcomeScreen() {
  return (
    <OnboardingPage
      step={0}
      title="Explore the World"
      body="Discover countries, take fun challenges, and build a personal atlas of everywhere you’ve been curious about."
      action={{ label: 'Continue', onPress: () => router.push('/onboarding/discover') }}
    >
      <OnboardingGlobe />
    </OnboardingPage>
  );
}
