// Onboarding screen 4 (Sign-in / Start Exploring). Per D-09 + ADR-0002 +
// `08-ONBOARDING §3 Screen 4`. Three actions:
//   - Continue with Google → C-06 native sheet → linkOrLogin
//   - Continue with Apple  → C-07 native sheet → linkOrLogin (iOS only)
//   - Start Exploring      → anonymous (already established by C-05
//                            bootstrap; this just marks onboarding done)
//
// After any success, mark `useUiStore.setOnboardingComplete(true)` —
// OnboardingGate auto-redirects to /(tabs).

import { useEffect, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { WifiOff } from 'lucide-react-native';
import { Button } from '@/components/button';
import { ErrorState } from '@/components/error-state';
import { ERROR_STATE_PRESETS } from '@/components/error-state-presets';
import { PagerDots } from '@/components/pager-dots';
import { Display1, Body, Caption } from '@/components/typography';
import { ApiError } from '@/auth/api';
import { isAppleAvailable, signInWithApple, AppleSignInError } from '@/auth/apple';
import { signInWithGoogle, GoogleSignInError } from '@/auth/google';
import { linkOrLogin } from '@/auth/linkOrLogin';
import { bootstrapSession } from '@/auth/session';
import { useAuthStore } from '@/stores/auth';
import { useUiStore } from '@/stores/ui';
import { ONBOARDING_PAGER_COUNT } from '@/onboarding/config';

type BusyState = null | 'google' | 'apple' | 'anonymous';

export default function OnboardingSignInScreen() {
  const { theme } = useUnistyles();
  const status = useAuthStore((s) => s.status);
  const [appleAvailable, setAppleAvailable] = useState(false);
  const [busy, setBusy] = useState<BusyState>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    isAppleAvailable().then(setAppleAvailable);
  }, []);

  // If bootstrap completely failed (no network, /auth/anonymous failed)
  // surface the dedicated network-error screen with a retry CTA.
  if (status === 'unauthenticated' && !busy) {
    return (
      <SafeAreaView
        style={{ flex: 1, backgroundColor: theme.colors.surface.background }}
      >
        <ErrorState
          Icon={WifiOff}
          title={ERROR_STATE_PRESETS.networkError.title}
          description={ERROR_STATE_PRESETS.networkError.description}
          action={{
            label: 'Try again',
            onPress: () => {
              setBusy('anonymous');
              setError(null);
              bootstrapSession()
                .catch(() => {
                  // bootstrapSession will have set status='unauthenticated'
                  // again; the error UI re-renders.
                })
                .finally(() => setBusy(null));
            },
          }}
        />
      </SafeAreaView>
    );
  }

  function completeOnboarding(): void {
    useUiStore.getState().setOnboardingComplete(true);
  }

  async function handleGoogle(): Promise<void> {
    setBusy('google');
    setError(null);
    try {
      const idToken = await signInWithGoogle();
      await linkOrLogin({ provider: 'google', idToken });
      completeOnboarding();
    } catch (err) {
      // Cancellation is silent — user changed their mind, no error UI.
      if (err instanceof GoogleSignInError && err.reason === 'cancelled') return;
      setError(messageFromError(err));
    } finally {
      setBusy(null);
    }
  }

  async function handleApple(): Promise<void> {
    setBusy('apple');
    setError(null);
    try {
      const { idToken, fullName } = await signInWithApple();
      await linkOrLogin({ provider: 'apple', idToken, fullName: fullName ?? undefined });
      completeOnboarding();
    } catch (err) {
      if (err instanceof AppleSignInError && err.reason === 'cancelled') return;
      setError(messageFromError(err));
    } finally {
      setBusy(null);
    }
  }

  function handleStartExploring(): void {
    // The AuthGate bootstrap has already created the anonymous session.
    // Mark onboarding done; OnboardingGate redirects to /(tabs).
    completeOnboarding();
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.surface.background }}>
      <View style={{ flex: 1, justifyContent: 'space-between', padding: theme.spacing.lg }}>
        <View style={{ flex: 1, justifyContent: 'center', gap: theme.spacing.base }}>
          <Display1 style={{ textAlign: 'center' }}>Ready to Explore?</Display1>
          <Body
            color={theme.colors.content.secondary}
            style={{ textAlign: 'center', paddingHorizontal: theme.spacing.lg }}
          >
            Sign in to sync your progress across devices, or start exploring
            right now — you can sign in any time.
          </Body>
        </View>

        <View style={{ gap: theme.spacing.md }}>
          <Button
            label="Continue with Google"
            block
            loading={busy === 'google'}
            disabled={busy !== null}
            onPress={handleGoogle}
            variant="secondary"
          />
          {appleAvailable ? (
            <Button
              label="Continue with Apple"
              block
              loading={busy === 'apple'}
              disabled={busy !== null}
              onPress={handleApple}
              variant="secondary"
            />
          ) : null}
          <Button
            label="Start Exploring"
            block
            loading={busy === 'anonymous'}
            disabled={busy !== null}
            onPress={handleStartExploring}
          />
          {error ? (
            <Caption color={theme.colors.feedback.danger.base} style={{ textAlign: 'center' }}>
              {error}
            </Caption>
          ) : null}
        </View>

        <View style={{ alignItems: 'center', paddingTop: theme.spacing.lg }}>
          <PagerDots count={ONBOARDING_PAGER_COUNT} activeIndex={3} />
        </View>
      </View>
    </SafeAreaView>
  );
}

function messageFromError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.code === 'ACCOUNT_ALREADY_LINKED') {
      return 'This account is already linked to another Wandolo user. Try signing in instead.';
    }
    return err.message;
  }
  if (err instanceof Error) return err.message;
  return 'Sign-in failed. Try again.';
}
