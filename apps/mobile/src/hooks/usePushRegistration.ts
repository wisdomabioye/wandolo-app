// Register this device for push once per signed-in session (Phase T). Native:
// needs a physical device for a real Expo token, so it no-ops on simulators and
// web. Permission → Expo push token → POST /push/tokens. Failures self-heal
// (the ref resets so the next mount retries).

import { useEffect, useRef } from 'react';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { registerPushToken } from '../api/push';
import { readToken } from '../auth/token';
import { getExpoPushTokenIfGranted, pushPlatform } from '../lib/expoPushToken';
import { useAuthStore } from '../stores/auth';

export function usePushRegistration(): void {
  const user = useAuthStore((s) => s.user);
  const done = useRef(false);

  useEffect(() => {
    const platform = pushPlatform();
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
        // Permission is granted now → the shared helper returns the token.
        const [expoToken, authToken] = await Promise.all([
          getExpoPushTokenIfGranted(),
          readToken(),
        ]);
        if (expoToken && authToken) await registerPushToken(authToken, expoToken, platform);
        else done.current = false; // couldn't get the token → retry next mount
      } catch {
        done.current = false; // network/permission hiccup → retry next mount
      }
    })();
  }, [user]);
}
