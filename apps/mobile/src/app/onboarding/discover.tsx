// Onboarding 2 — the daily discovery.

import { router } from 'expo-router';
import { DiscoveryCard } from '@/components/cards/discovery-card';
import { OnboardingPage } from '@/components/onboarding-page';
import { ONBOARDING_SAMPLE_DISCOVERY } from '@/onboarding/sample';

export default function OnboardingDiscoverScreen() {
  return (
    <OnboardingPage
      step={1}
      title="Daily Discoveries"
      body="Every day we surface a new country with a quick fact you can share."
      action={{ label: 'Continue', onPress: () => router.push('/onboarding/challenge') }}
    >
      <DiscoveryCard {...ONBOARDING_SAMPLE_DISCOVERY} />
    </OnboardingPage>
  );
}
