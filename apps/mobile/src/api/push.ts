// /push/tokens client wrappers (Phase T). `authToken` is the bearer JWT;
// `expoPushToken` is the device's Expo push token being (un)registered.

import { PUSH_PATHS, type PushPlatform } from '@wandolo/shared';
import { jsonHeaders, request, type ApiClientOptions } from './client';

export async function registerPushToken(
  authToken: string,
  expoPushToken: string,
  platform: PushPlatform,
  opts: ApiClientOptions = {},
): Promise<void> {
  await request<{ ok: true }>(
    PUSH_PATHS.tokens,
    { method: 'POST', headers: jsonHeaders(authToken), body: JSON.stringify({ token: expoPushToken, platform }) },
    opts,
  );
}

export async function removePushToken(
  authToken: string,
  expoPushToken: string,
  opts: ApiClientOptions = {},
): Promise<void> {
  await request<{ ok: true }>(
    PUSH_PATHS.tokens,
    { method: 'DELETE', headers: jsonHeaders(authToken), body: JSON.stringify({ token: expoPushToken }) },
    opts,
  );
}
