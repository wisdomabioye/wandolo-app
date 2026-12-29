// Onboarding 4 — start exploring. There are no accounts, so this just marks
// onboarding done; OnboardingGate then redirects to /(tabs).

import { OnboardingGlobe } from '@/components/onboarding-globe';
import { OnboardingPage } from '@/components/onboarding-page';
import { useUiStore } from '@/stores/ui';

export default function OnboardingStartScreen() {
  return (
    <OnboardingPage
      step={3}
      title="Ready to Explore?"
      body="No sign-up needed. Your progress stays on this phone, and you can back it up from your profile."
      action={{
        label: 'Start Exploring',
        onPress: () => useUiStore.getState().setOnboardingComplete(true),
      }}
    >
      <OnboardingGlobe />
    </OnboardingPage>
  );
}
