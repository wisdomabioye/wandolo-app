// Expo push-token acquisition, shared by registration (usePushRegistration) and
// deregistration (signOut) so the device/permission/projectId logic lives once.

import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import type { PushPlatform } from '@wandolo/shared';

/** This device's push platform, or null on web (not a target). */
export function pushPlatform(): PushPlatform | null {
  if (Platform.OS === 'ios') return 'ios';
  if (Platform.OS === 'android') return 'android';
  return null;
}

function easProjectId(): string | undefined {
  const id = Constants.expoConfig?.extra?.eas?.projectId;
  return typeof id === 'string' ? id : undefined;
}

/** This device's Expo push token, or null when unavailable: simulator/web, no
 *  ALREADY-granted permission, or a fetch error. Does NOT prompt — callers that
 *  want to prompt (registration) request permission first. Never throws. */
export async function getExpoPushTokenIfGranted(): Promise<string | null> {
  if (!Device.isDevice || !pushPlatform()) return null;
  try {
    const { granted } = await Notifications.getPermissionsAsync();
    if (!granted) return null;
    const projectId = easProjectId();
    const { data } = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined,
    );
    return data;
  } catch {
    return null;
  }
}
