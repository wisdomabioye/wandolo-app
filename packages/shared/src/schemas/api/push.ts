// Push-notification registration (Phase T). The client registers its Expo push
// token so the server can reach the device; tokens are upserted (reassigned to
// the current user if the device changed hands) and removed on sign-out.

import { z } from 'zod';
import { PUSH_PLATFORMS } from '../../enums/push-platform';

export const PUSH_PATHS = {
  /** POST — register/refresh this device's Expo push token. */
  tokens: '/push/tokens',
} as const;

/** Expo push tokens look like `ExponentPushToken[xxxxxxxx]`. We keep validation
 *  loose (just non-empty, bounded) so an SDK format tweak doesn't break us. */
export const ExpoPushTokenSchema = z.string().min(1).max(255);

export const RegisterPushTokenRequestSchema = z.object({
  token: ExpoPushTokenSchema,
  platform: z.enum(PUSH_PLATFORMS),
});
export type RegisterPushTokenRequest = z.infer<typeof RegisterPushTokenRequestSchema>;

/** Sign-out path — remove just this device's token. */
export const RemovePushTokenRequestSchema = z.object({ token: ExpoPushTokenSchema });
export type RemovePushTokenRequest = z.infer<typeof RemovePushTokenRequestSchema>;

export const PushTokenResponseSchema = z.object({ ok: z.literal(true) });
export type PushTokenResponse = z.infer<typeof PushTokenResponseSchema>;
