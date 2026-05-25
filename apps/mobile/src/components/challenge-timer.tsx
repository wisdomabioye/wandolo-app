// ChallengeTimer — 60s countdown UI. Pure-JS interval tick driving a
// numeric label + horizontal progress bar. Pauses on AppState transition
// to non-active, resumes on return. Fires `onExpire` exactly once at 0.
//
// Visual progression per `04-DESIGN-BRIEF §6` color thresholds:
//   - 'ok'      → success tone (jade)
//   - 'warning' → brand secondary tone (saffron via brand.warning)
//   - 'danger'  → danger tone (error red)

import { useEffect, useMemo, useRef, useState } from 'react';
import { AppState, type AppStateStatus, View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { Mono } from './typography';
import {
  remainingSeconds,
  severityForRemaining,
  timerProgress,
  type TimerSeverity,
} from './challenge-timer.helpers';

const TICK_MS = 250;
const HEIGHT = 6;

export interface ChallengeTimerProps {
  /** ms-epoch when the timer started. Pass once and don't recreate. */
  startedAt: number;
  /** Optional: external "extra pause" applied (e.g., reduced-motion freeze). */
  extraPausedMs?: number;
  onExpire: () => void;
}

export function ChallengeTimer({
  startedAt,
  extraPausedMs = 0,
  onExpire,
}: ChallengeTimerProps) {
  const { theme } = useUnistyles();
  const pausedMsRef = useRef(extraPausedMs);
  const pausedAtRef = useRef<number | null>(null);
  const previousAppState = useRef<AppStateStatus>(AppState.currentState);
  const expiredRef = useRef(false);

  const [now, setNow] = useState(() => Date.now());

  // Tick — drive both the visual + the expiry check.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(id);
  }, []);

  // AppState listener — accumulate paused time while backgrounded.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      const wasActive = previousAppState.current === 'active';
      previousAppState.current = next;
      if (wasActive && next !== 'active') {
        pausedAtRef.current = Date.now();
      } else if (!wasActive && next === 'active' && pausedAtRef.current !== null) {
        pausedMsRef.current += Date.now() - pausedAtRef.current;
        pausedAtRef.current = null;
        setNow(Date.now());
      }
    });
    return () => sub.remove();
  }, []);

  const remaining = remainingSeconds(startedAt, pausedMsRef.current, now);
  const progress = timerProgress(startedAt, pausedMsRef.current, now);
  const severity = severityForRemaining(remaining);

  // Fire onExpire once when the count hits 0.
  useEffect(() => {
    if (remaining === 0 && !expiredRef.current) {
      expiredRef.current = true;
      onExpire();
    }
  }, [remaining, onExpire]);

  const color = severityColor(severity, theme.colors);
  const trackColor = theme.colors.surface.inset;

  const label = useMemo(() => {
    const mm = Math.floor(remaining / 60);
    const ss = remaining % 60;
    return `${mm}:${ss.toString().padStart(2, '0')}`;
  }, [remaining]);

  return (
    <View style={{ gap: theme.spacing.xs }}>
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'flex-end',
          alignItems: 'center',
          gap: theme.spacing.xs,
        }}
        accessibilityLabel={`Time remaining: ${label}`}
      >
        <Mono color={color}>{label}</Mono>
      </View>
      <View
        style={{
          height: HEIGHT,
          width: '100%',
          backgroundColor: trackColor,
          borderRadius: HEIGHT / 2,
          overflow: 'hidden',
        }}
      >
        <View
          style={{
            width: `${Math.round(progress * 100)}%`,
            height: '100%',
            backgroundColor: color,
          }}
        />
      </View>
    </View>
  );
}

function severityColor(
  severity: TimerSeverity,
  c: ReturnType<typeof useUnistyles>['theme']['colors'],
): string {
  switch (severity) {
    case 'danger':
      return c.feedback.danger.base;
    case 'warning':
      return c.feedback.warning.base;
    case 'ok':
    default:
      return c.feedback.success.base;
  }
}
