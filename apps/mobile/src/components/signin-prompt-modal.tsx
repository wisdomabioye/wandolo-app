// Sign-in prompt modal. Per D-10 spec + `08-ONBOARDING §5`.
// Dismissable, never blocking. Calls into the Google/Apple link flow via
// `linkOrLogin` so a successful sign-in preserves the anonymous user's
// `users.id` + all `user_progress` rows.

import { useEffect, useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { X } from 'lucide-react-native';
import { Button } from './button';
import { IconButton } from './icon-button';
import { Title2, Body, Caption } from './typography';
import { Card } from './card';
import { ApiError } from '../auth/api';
import {
  AppleSignInError,
  isAppleAvailable,
  signInWithApple,
} from '../auth/apple';
import { GoogleSignInError, signInWithGoogle } from '../auth/google';
import { linkOrLogin } from '../auth/linkOrLogin';
import { SIGN_IN_PROMPT_COPY } from '../auth/prompt-config';
import {
  dismissPrompt,
  type SignInPromptTrigger,
} from '../auth/prompt-controller';

export interface SignInPromptModalProps {
  /** Trigger that opened the modal — drives the copy. */
  trigger: SignInPromptTrigger;
  visible: boolean;
  onClose: () => void;
}

type BusyState = null | 'google' | 'apple';

export function SignInPromptModal({ trigger, visible, onClose }: SignInPromptModalProps) {
  const { theme } = useUnistyles();
  const copy = SIGN_IN_PROMPT_COPY[trigger];
  const [busy, setBusy] = useState<BusyState>(null);
  const [appleAvailable, setAppleAvailable] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) isAppleAvailable().then(setAppleAvailable);
  }, [visible]);

  function close(viaDismiss: boolean): void {
    if (viaDismiss) dismissPrompt(trigger);
    setError(null);
    onClose();
  }

  async function handleGoogle(): Promise<void> {
    setBusy('google');
    setError(null);
    try {
      const idToken = await signInWithGoogle();
      await linkOrLogin({ provider: 'google', idToken });
      // Successful link — close without recording dismissal.
      close(false);
    } catch (err) {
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
      close(false);
    } catch (err) {
      if (err instanceof AppleSignInError && err.reason === 'cancelled') return;
      setError(messageFromError(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => close(true)}
    >
      <Pressable
        // Tap-outside dismiss
        onPress={() => close(true)}
        style={{
          flex: 1,
          backgroundColor: theme.colors.surface.overlay,
          alignItems: 'center',
          justifyContent: 'center',
          padding: theme.spacing.lg,
        }}
      >
        {/* Stop tap propagation when pressing inside the card */}
        <Pressable onPress={() => {}}>
          <Card elevation="raised" style={{ width: '100%', gap: theme.spacing.base }}>
            <View
              style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}
            >
              <View style={{ flex: 1, gap: theme.spacing.xs }}>
                <Title2>{copy.title}</Title2>
                <Body color={theme.colors.content.secondary}>{copy.description}</Body>
              </View>
              <IconButton
                accessibilityLabel="Dismiss"
                icon={({ color, size }) => <X color={color} size={size} />}
                onPress={() => close(true)}
              />
            </View>
            <View style={{ gap: theme.spacing.sm }}>
              <Button
                label={copy.primaryLabel}
                block
                loading={busy === 'google'}
                disabled={busy !== null}
                onPress={handleGoogle}
              />
              {appleAvailable ? (
                <Button
                  label="Continue with Apple"
                  variant="secondary"
                  block
                  loading={busy === 'apple'}
                  disabled={busy !== null}
                  onPress={handleApple}
                />
              ) : null}
              <Button label="Not now" variant="ghost" block onPress={() => close(true)} />
              {error ? (
                <Caption
                  color={theme.colors.feedback.danger.base}
                  style={{ textAlign: 'center' }}
                >
                  {error}
                </Caption>
              ) : null}
            </View>
          </Card>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function messageFromError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.code === 'ACCOUNT_ALREADY_LINKED') {
      return 'This account is already linked to another Roamer user.';
    }
    return err.message;
  }
  if (err instanceof Error) return err.message;
  return 'Sign-in failed. Try again.';
}
