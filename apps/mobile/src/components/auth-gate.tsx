// Renders nothing until the session is bootstrapped. Per ADR-0002 + C-05
// + `08-ONBOARDING §4`: "tap Start Exploring → home in <2s".
//
// We hold the children behind a transparent View while `useAuthStore.status`
// is 'loading'. The AnimatedSplashOverlay (rendered just above in
// `_layout.tsx`) provides the visual; this gate just blocks the tree.

import { useEffect } from 'react';
import { View } from 'react-native';
import type { PropsWithChildren } from 'react';
import { useAuthStore } from '../stores/auth';
import { bootstrapSession } from '../auth/session';

export function AuthGate({ children }: PropsWithChildren) {
  const status = useAuthStore((s) => s.status);

  useEffect(() => {
    // Fire once on mount. bootstrapSession is idempotent (cached user paint +
    // /auth/me revalidate OR anonymous create); errors at the top level are
    // surfaced via Sentry in O-03 (TODO when that stage lands).
    void bootstrapSession();
  }, []);

  if (status === 'loading') {
    return <View />;
  }
  return <>{children}</>;
}
