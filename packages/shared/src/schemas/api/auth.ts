// Request / response schemas for `services/api/src/routes/auth/*`.
// Per C-04 + ADR-0002.

import { z } from 'zod';
import { AUTH_PROVIDERS, OAUTH_AUTH_PROVIDERS } from '../../enums/auth-provider';
import { UserSchema } from '../entities/user';

// ─── /auth/anonymous ────────────────────────────────────────────────────────
// Mobile generates a stable device id (UUID-v4 typically) in expo-secure-store
// on first launch and POSTs it. Re-posting the same id returns the same user.

export const AnonymousLoginRequestSchema = z.object({
  deviceId: z.string().min(16).max(128),
});
export type AnonymousLoginRequest = z.infer<typeof AnonymousLoginRequestSchema>;

// ─── /auth/login (OAuth find-or-create) ─────────────────────────────────────

export const OAuthLoginRequestSchema = z.object({
  provider: z.enum(OAUTH_AUTH_PROVIDERS),
  idToken: z.string().min(1),
});
export type OAuthLoginRequest = z.infer<typeof OAuthLoginRequestSchema>;

// ─── /auth/upgrade (anonymous → OAuth) ─────────────────────────────────────

export const UpgradeRequestSchema = z.object({
  provider: z.enum(OAUTH_AUTH_PROVIDERS),
  idToken: z.string().min(1),
  /** Apple sends `fullName` only on the FIRST sign-in for a client.
   *  Mobile captures and forwards it once; subsequent upgrades omit it. */
  fullName: z.string().min(1).max(120).optional(),
});
export type UpgradeRequest = z.infer<typeof UpgradeRequestSchema>;

// ─── /auth/merge ───────────────────────────────────────────────────────────
// Called (authenticated as the real account) after `linkOrLogin`'s
// ACCOUNT_ALREADY_LINKED fallback: merge the abandoned anonymous session's
// progress into the now-signed-in account. The body carries the anonymous JWT
// whose owner is the merge SOURCE; the bearer token authenticates the TARGET.

export const MergeRequestSchema = z.object({
  anonymousToken: z.string().min(1),
});
export type MergeRequest = z.infer<typeof MergeRequestSchema>;

// ─── Common response shape ─────────────────────────────────────────────────
// All three auth-success endpoints return the same envelope: a fresh JWT +
// the user row. Centralized so /auth/me, /auth/login, /auth/upgrade,
// /auth/anonymous all share one type.

export const AuthSuccessDataSchema = z.object({
  token: z.string().min(1),
  user: UserSchema,
});
export type AuthSuccessData = z.infer<typeof AuthSuccessDataSchema>;

// ─── /auth/me ──────────────────────────────────────────────────────────────
// V1: just returns the user. Stats (xp rank, etc.) come in J-* phase.

export const MeResponseDataSchema = z.object({
  user: UserSchema,
});
export type MeResponseData = z.infer<typeof MeResponseDataSchema>;

// Re-export the provider enums for routes that branch on provider.
export { AUTH_PROVIDERS, OAUTH_AUTH_PROVIDERS };

// ─── API path constants ────────────────────────────────────────────────────
// Both the api server (Fastify routes) and the mobile client (fetch URL
// builder) must agree on these strings. Single source of truth.

export const AUTH_PATHS = {
  anonymous: '/auth/anonymous',
  login: '/auth/login',
  upgrade: '/auth/upgrade',
  merge: '/auth/merge',
  me: '/auth/me',
} as const;

export type AuthPath = (typeof AUTH_PATHS)[keyof typeof AUTH_PATHS];
