// Single global mount for `<SignInPromptModal>`. Sits inside `_layout.tsx`
// so any screen can drive it via `useSignInPromptStore` without each
// screen owning modal state.
//
// Defense in depth: re-checks `isAnonymous` on every render. If the user
// completes the upgrade (anonymous → google/apple), `isAnonymous` flips
// and this returns null even if `visible` is still true for one render —
// prevents stale post-success modal content.

import { SignInPromptModal } from './signin-prompt-modal';
import { useAuthStore } from '../stores/auth';
import { useSignInPromptStore } from '../stores/signInPrompt';
import { resolveGlobalPrompt } from './global-signin-prompt-resolve';

export function GlobalSignInPrompt(): React.JSX.Element | null {
  const visible = useSignInPromptStore((s) => s.visible);
  const trigger = useSignInPromptStore((s) => s.trigger);
  const isUserInitiated = useSignInPromptStore((s) => s.isUserInitiated);
  const close = useSignInPromptStore((s) => s.close);
  const isAnonymous = useAuthStore((s) => s.isAnonymous);

  const resolved = resolveGlobalPrompt({ visible, trigger, isUserInitiated, isAnonymous });
  if (!resolved.show || resolved.trigger === null) return null;

  return (
    <SignInPromptModal
      trigger={resolved.trigger}
      visible
      onClose={close}
      recordDismissals={resolved.recordDismissals}
    />
  );
}
