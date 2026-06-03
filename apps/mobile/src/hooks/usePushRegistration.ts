// Register this device for push once per signed-in session (Phase T). Native:
// needs a physical device for a real Expo token, so it no-ops on simulators and
// web. Permission → Expo push token → POST /push/tokens. Failures self-heal
// (the ref resets so the next mount retries).

import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import type { PushPlatform } from '@wandolo/shared';
import { registerPushToken } from '../api/push';
import { readToken } from '../auth/token';
import { useAuthStore } from '../stores/auth';

function currentPlatform(): PushPlatform | null {
  if (Platform.OS === 'ios') return 'ios';
  if (Platform.OS === 'android') return 'android';
  return null;
}

function easProjectId(): string | undefined {
  const id = Constants.expoConfig?.extra?.eas?.projectId;
  return typeof id === 'string' ? id : undefined;
}

export function usePushRegistration(): void {
  const user = useAuthStore((s) => s.user);
  const done = useRef(false);

  useEffect(() => {
    const platform = currentPlatform();
    if (!user || done.current || !Device.isDevice || !platform) return;
    done.current = true;

    void (async () => {
      try {
        const existing = await Notifications.getPermissionsAsync();
        const granted = existing.granted || (await Notifications.requestPermissionsAsync()).granted;
        if (!granted) {
          done.current = false; // let a later mount re-ask
          return;
        }
        const projectId = easProjectId();
        const { data: expoToken } = await Notifications.getExpoPushTokenAsync(
          projectId ? { projectId } : undefined,
        );
        const authToken = await readToken();
        if (authToken) await registerPushToken(authToken, expoToken, platform);
      } catch {
        done.current = false; // network/permission hiccup → retry next mount
      }
    })();
  }, [user]);
}
