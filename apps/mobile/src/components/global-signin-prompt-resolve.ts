// Pure store → modal-prop mapping for `<GlobalSignInPrompt>`. Lives in its
// own file (no React / RN imports) so the unit tests don't transitively
// load lucide-react-native + the SignInPromptModal tree.

import type { SignInPromptTrigger } from '../auth/prompt-controller';

export interface GlobalPromptInputs {
  visible: boolean;
  trigger: SignInPromptTrigger | null;
  isUserInitiated: boolean;
  isAnonymous: boolean;
}

export interface GlobalPromptResolved {
  show: boolean;
  trigger: SignInPromptTrigger | null;
  recordDismissals: boolean;
}

/** Decide whether/how to render the global sign-in prompt:
 *  - Skip render when nothing is queued OR the user has already upgraded.
 *  - `recordDismissals=false` for user-initiated opens so the Profile CTA
 *    doesn't push the ambient `after-3-explorations` trigger into extended
 *    cooldown when dismissed. */
export function resolveGlobalPrompt(state: GlobalPromptInputs): GlobalPromptResolved {
  const show = state.visible && state.trigger !== null && state.isAnonymous;
  return {
    show,
    trigger: state.trigger,
    recordDismissals: !state.isUserInitiated,
  };
}
