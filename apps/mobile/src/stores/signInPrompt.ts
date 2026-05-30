// Single global controller for `<SignInPromptModal>`. Per D-10 + `08-ONBOARDING §5`.
//
// The modal is mounted once in `app/_layout.tsx`; any screen drives it via
// this store. Two entry points so cooldown semantics stay explicit at the
// call site:
//   - `requestPrompt(trigger)` — ambient/contextual (after-challenge,
//     after-3-explorations, level-3, ...). Respects the 24h / 7d cooldown
//     in `prompt-controller.ts`. Returns `true` if the modal will open.
//   - `openPrompt(trigger)` — user-initiated ("Save your progress" CTA on
//     the Profile tab). Bypasses cooldown — when the user explicitly taps,
//     never silently no-op.
//
// Both no-op for already-signed-in users (nothing to upgrade).

import { create } from 'zustand';
import { useAuthStore } from './auth';
import { shouldShowPrompt, type SignInPromptTrigger } from '../auth/prompt-controller';

interface SignInPromptState {
  visible: boolean;
  trigger: SignInPromptTrigger | null;
  /** True when opened via `openPrompt` (user tap). Drives whether dismissal
   *  on close is recorded against the ambient cooldown counter. */
  isUserInitiated: boolean;

  /** Ambient trigger — respects cooldown + isAnonymous. Returns whether the modal opened. */
  requestPrompt: (trigger: SignInPromptTrigger) => boolean;

  /** User-initiated trigger — bypasses cooldown but still requires isAnonymous. */
  openPrompt: (trigger: SignInPromptTrigger) => boolean;

  /** Close without recording a dismissal (e.g. on successful sign-in). */
  close: () => void;
}

export const useSignInPromptStore = create<SignInPromptState>((set) => ({
  visible: false,
  trigger: null,
  isUserInitiated: false,

  requestPrompt: (trigger) => {
    const { isAnonymous } = useAuthStore.getState();
    if (!shouldShowPrompt(trigger, isAnonymous)) return false;
    set({ visible: true, trigger, isUserInitiated: false });
    return true;
  },

  openPrompt: (trigger) => {
    const { isAnonymous } = useAuthStore.getState();
    if (!isAnonymous) return false;
    set({ visible: true, trigger, isUserInitiated: true });
    return true;
  },

  close: () => set({ visible: false }),
}));
