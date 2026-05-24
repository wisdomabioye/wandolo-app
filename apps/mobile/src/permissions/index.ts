// Permission layer — high-level "ask if it's time" helpers per
// `08-ONBOARDING §7`. Composes the per-kind request helpers + the
// trigger controller's ask-history storage.
//
// Call sites:
//   - `maybeAskPush()` — after `achievement_unlocked` event fires (I-06)
//   - `maybeAskLocation()` — on tap of the globe "center on me" (G-04)
//   - `maybeAskAtt()` — on 3rd session cold start (called from _layout.tsx)

import { Platform } from 'react-native';
import { requestAttPermission } from './att';
import { requestLocationPermission } from './location';
import { requestPushPermission } from './push';
import {
  evaluateTrigger,
  getSessionCount,
  loadAskHistory,
  recordAsk,
  saveAskHistory,
} from './trigger-controller';
import type { PermissionKind, PermissionStatus } from './types';

/** Threshold for the ATT trigger — ask only on session 3+ per spec. */
const ATT_SESSION_THRESHOLD = 3;

const REQUESTERS: Record<PermissionKind, () => Promise<PermissionStatus>> = {
  push: requestPushPermission,
  location: requestLocationPermission,
  att: requestAttPermission,
};

async function maybeAsk(kind: PermissionKind): Promise<PermissionStatus | null> {
  const history = loadAskHistory();
  if (!evaluateTrigger({ history, kind })) {
    // Already asked + got a definitive answer — surface cached status to the caller.
    return history[kind]?.result ?? null;
  }
  const result = await REQUESTERS[kind]();
  saveAskHistory(recordAsk({ now: Date.now(), history, kind, result }));
  return result;
}

export function maybeAskPush(): Promise<PermissionStatus | null> {
  return maybeAsk('push');
}

export function maybeAskLocation(): Promise<PermissionStatus | null> {
  return maybeAsk('location');
}

/**
 * ATT ask gated on session count AND iOS platform. Other OSes return 'granted'
 * immediately and never run the trigger.
 */
export async function maybeAskAtt(): Promise<PermissionStatus | null> {
  if (Platform.OS !== 'ios') return 'granted';
  if (getSessionCount() < ATT_SESSION_THRESHOLD) return null;
  return maybeAsk('att');
}

export type { PermissionKind, PermissionStatus } from './types';
export { incrementSessionCount } from './trigger-controller';
