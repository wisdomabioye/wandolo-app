// Location permission. Per D-16 — asked ONLY when the user taps the
// "center on me" button on the globe (G-04), never proactively.
//
// V1 only needs foreground location; background is V2 (T-04 push streaks).

import * as Location from 'expo-location';
import type { PermissionStatus } from './types';

export async function getLocationPermissionStatus(): Promise<PermissionStatus> {
  const { status, canAskAgain } = await Location.getForegroundPermissionsAsync();
  return normalize(status, canAskAgain);
}

export async function requestLocationPermission(): Promise<PermissionStatus> {
  const { status, canAskAgain } = await Location.requestForegroundPermissionsAsync();
  return normalize(status, canAskAgain);
}

function normalize(
  status: Location.PermissionStatus,
  canAskAgain: boolean,
): PermissionStatus {
  if (status === 'granted') return 'granted';
  if (status === 'undetermined') return 'undetermined';
  return canAskAgain ? 'denied' : 'blocked';
}
