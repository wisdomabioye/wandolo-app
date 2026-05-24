// F-16. Re-fetches /auth/me and invalidates server-side query caches when
// the app foregrounds from background after a non-trivial idle window.
//
// Rationale:
//   - Rapid background/foreground cycles (lock screen toggle) shouldn't
//     hammer the API; gate by IDLE_THRESHOLD_MS.
//   - On a real return-from-elsewhere we want fresh XP/streak/level so
//     the user sees server-side state that may have changed on another
//     device (M-03 RevenueCat webhook → premium flag also rides on this).

import { useEffect, useRef } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { refreshSession } from '../auth/refreshSession';
import { queryKeys } from '../query/keys';

/** 5 min — anything shorter is "screen lock" not "returned from elsewhere". */
export const IDLE_THRESHOLD_MS = 5 * 60_000;

export function useAppForegroundRefresh(): void {
  const qc = useQueryClient();
  const lastActiveAt = useRef(Date.now());
  const previousState = useRef<AppStateStatus>(AppState.currentState);

  useEffect(() => {
    const onChange = (next: AppStateStatus): void => {
      const wasBackground =
        previousState.current === 'background' || previousState.current === 'inactive';
      previousState.current = next;

      if (next !== 'active') {
        lastActiveAt.current = Date.now();
        return;
      }
      if (!wasBackground) return;
      const idleMs = Date.now() - lastActiveAt.current;
      lastActiveAt.current = Date.now();
      if (idleMs < IDLE_THRESHOLD_MS) return;

      void refreshSession();
      void qc.invalidateQueries({ queryKey: queryKeys.auth.me() });
      void qc.invalidateQueries({ queryKey: queryKeys.daily.today() });
    };
    const sub = AppState.addEventListener('change', onChange);
    return () => sub.remove();
  }, [qc]);
}
