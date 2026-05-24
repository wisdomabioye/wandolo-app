// Push notification permission. Per D-16 + `08-ONBOARDING §7` —
// ask after the user unlocks their first achievement (not on cold launch).
//
// Returns a normalized `PermissionStatus`; caller updates ask history via
// trigger-controller after the OS dialog resolves.

import * as Notifications from 'expo-notifications';
import type { PermissionStatus } from './types';

export async function getPushPermissionStatus(): Promise<PermissionStatus> {
  const { status, canAskAgain } = await Notifications.getPermissionsAsync();
  return normalize(status, canAskAgain);
}

export async function requestPushPermission(): Promise<PermissionStatus> {
  const { status, canAskAgain } = await Notifications.requestPermissionsAsync();
  return normalize(status, canAskAgain);
}

function normalize(
  status: Notifications.PermissionStatus,
  canAskAgain: boolean,
): PermissionStatus {
  if (status === 'granted') return 'granted';
  if (status === 'undetermined') return 'undetermined';
  // 'denied' from the OS — distinguish blocked (can't re-prompt) vs denied.
  return canAskAgain ? 'denied' : 'blocked';
}
