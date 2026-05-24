// OnboardingGate — redirects to /onboarding while `useUiStore.onboardingComplete`
// is false. Pairs with AuthGate: AuthGate resolves the session, then
// OnboardingGate decides whether to show onboarding or the (tabs) shell.
//
// Lives inside <AuthGate> in `_layout.tsx` so we never gate before the
// MMKV hydration has completed (status flips from 'loading' on auth
// resolve; onboardingComplete is hydrated alongside auth).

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
