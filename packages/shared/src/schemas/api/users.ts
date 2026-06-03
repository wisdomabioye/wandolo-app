// User-management endpoints. Per F-13.
//
// Distinct from `/auth/me` (which exists to confirm the current token's
// identity). `/users/me` carries the profile-editing + account-deletion
// surface so an attacker who compromises one set of writes can't trivially
// pivot through the auth path.

import { z } from 'zod';
import { UserSchema } from '../entities/user';

export const USERS_PATHS = {
  me: '/users/me',
  export: '/users/me/export',
} as const;

// ─── PATCH /users/me ────────────────────────────────────────────────────────

/** Display-name constraints per `03-ARCH §3 Users.displayName`. */
export const DISPLAY_NAME_MIN = 1;
export const DISPLAY_NAME_MAX = 50;
/** Avatar URL hard cap — Cloudflare R2 keys are well under this. */
export const AVATAR_URL_MAX = 2048;

/** Public, URL-safe, case-insensitive-unique handle (Phase V social discovery).
 *  Normalized to lowercase; must start with a letter, then letters/digits/`_`. */
export const USERNAME_MIN = 3;
export const USERNAME_MAX = 20;
export const USERNAME_REGEX = /^[a-z][a-z0-9_]*$/;
export const UsernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(USERNAME_MIN)
  .max(USERNAME_MAX)
  .regex(
    USERNAME_REGEX,
    'Username must start with a letter and use only lowercase letters, numbers, or underscores.',
  );

export const UpdateUserMeRequestSchema = z
  .object({
    /** Pass `null` to clear; omit to leave unchanged. */
    displayName: z
      .string()
      .trim()
      .min(DISPLAY_NAME_MIN)
      .max(DISPLAY_NAME_MAX)
      .nullable()
      .optional(),
    avatarUrl: z.string().url().max(AVATAR_URL_MAX).nullable().optional(),
    /** Claim/change the public handle. Not clearable (omit to leave unchanged). */
    username: UsernameSchema.optional(),
  })
  .refine(
    (v) => v.displayName !== undefined || v.avatarUrl !== undefined || v.username !== undefined,
    { message: 'At least one of displayName, avatarUrl, or username is required.' },
  );
export type UpdateUserMeRequest = z.infer<typeof UpdateUserMeRequestSchema>;

export const UserResponseSchema = z.object({ user: UserSchema });
export type UserResponse = z.infer<typeof UserResponseSchema>;

// ─── DELETE /users/me ───────────────────────────────────────────────────────

/** Per `02-STACK §10` — delete requires a token issued within the last 5 minutes. */
export const DELETE_REAUTH_WINDOW_SECONDS = 5 * 60;

/** Q-06 — GDPR data export requires a slightly broader recent-auth window. */
export const EXPORT_REAUTH_WINDOW_SECONDS = 15 * 60;

export const DeleteUserMeResponseSchema = z.object({ ok: z.literal(true) });
export type DeleteUserMeResponse = z.infer<typeof DeleteUserMeResponseSchema>;

// ─── GET /users/me/export (Q-06) ───────────────────────────────────────────

/** GDPR data export envelope. V1 ships inline JSON (no signed URL). The
 *  shape mirrors the underlying tables so a user can re-import elsewhere. */
export const ExportResponseSchema = z.object({
  generatedAt: z.string(),
  user: UserSchema,
  /** Each `user_progress` row plus the country `code`+`name` for legibility. */
  progress: z.array(
    z.object({
      countryCode: z.string(),
      countryName: z.string(),
      firstExploredAt: z.string(),
      lastVisitedAt: z.string(),
      completed: z.boolean(),
      savedToJournal: z.boolean(),
      journalNote: z.string().nullable(),
    }),
  ),
  challenges: z.array(
    z.object({
      countryCode: z.string(),
      countryName: z.string(),
      score: z.number().int().min(0),
      totalQuestions: z.number().int().min(0),
      timeSeconds: z.number().int().min(0),
      xpEarned: z.number().int().min(0),
      completedAt: z.string(),
    }),
  ),
  achievements: z.array(
    z.object({
      slug: z.string(),
      title: z.string(),
      unlockedAt: z.string(),
    }),
  ),
});
export type ExportResponse = z.infer<typeof ExportResponseSchema>;
