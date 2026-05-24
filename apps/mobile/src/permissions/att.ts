// App Tracking Transparency (iOS only). Per D-16 — ask after the 3rd
// session per `08-ONBOARDING §7` (gives user time to see value before
// the system prompt appears).
//
// Android + web: returns 'granted' immediately (no equivalent OS prompt).

import { Platform } from 'react-native';
import * as TrackingTransparency from 'expo-tracking-transparency';
import type { PermissionStatus } from './types';

export async function getAttPermissionStatus(): Promise<PermissionStatus> {
  if (Platform.OS !== 'ios') return 'granted';
  const { status } = await TrackingTransparency.getTrackingPermissionsAsync();
  return normalize(status);
}

export async function requestAttPermission(): Promise<PermissionStatus> {
  if (Platform.OS !== 'ios') return 'granted';
  const { status } = await TrackingTransparency.requestTrackingPermissionsAsync();
  return normalize(status);
}

function normalize(status: TrackingTransparency.PermissionStatus): PermissionStatus {
  if (status === 'granted') return 'granted';
  if (status === 'undetermined') return 'undetermined';
  // 'denied' OR 'restricted' (parental controls) — both mean we can't track.
  return 'denied';
}
