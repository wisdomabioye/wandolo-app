// OnboardingGate — redirects to /onboarding while `useUiStore.onboardingComplete`
// is false. `_layout.tsx` hydrates storage before this renders.

import { Redirect, useSegments } from 'expo-router';
import type { PropsWithChildren } from 'react';
import { useUiStore } from '../stores/ui';

const ONBOARDING_SEGMENT = 'onboarding';

export function OnboardingGate({ children }: PropsWithChildren) {
  const onboardingComplete = useUiStore((s) => s.onboardingComplete);
  const segments = useSegments();

  const isInOnboarding = segments[0] === ONBOARDING_SEGMENT;

  if (!onboardingComplete && !isInOnboarding) {
    return <Redirect href="/onboarding" />;
  }
  if (onboardingComplete && isInOnboarding) {
    return <Redirect href="/(tabs)" />;
  }
  return <>{children}</>;
}
