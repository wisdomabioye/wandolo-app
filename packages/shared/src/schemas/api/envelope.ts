import { z } from 'zod';

// Per 03-ARCHITECTURE.md §10 — every API response uses this envelope.
export const ERROR_CODES = [
  'AUTH_REQUIRED',
  'AUTH_EXPIRED',
  'FORBIDDEN',
  'NOT_FOUND',
  'RATE_LIMITED',
  'DAILY_LIMIT_REACHED',
  'PREMIUM_REQUIRED',
  'VALIDATION_ERROR',
  'INTERNAL_ERROR',
  // Added in C-04 per ADR-0002: `/auth/upgrade` rejects when the OAuth sub
  // already belongs to a different users row. Mobile surfaces "this account
  // is already linked; sign in instead?" modal per `08-ONBOARDING §5`.
  'ACCOUNT_ALREADY_LINKED',
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

// Default HTTP status per ErrorCode. Routes may override (e.g. some 4xx → 4xx).
export const HTTP_STATUS_FOR_ERROR: Record<ErrorCode, number> = {
  AUTH_REQUIRED: 401,
  AUTH_EXPIRED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  RATE_LIMITED: 429,
  DAILY_LIMIT_REACHED: 403,
  PREMIUM_REQUIRED: 403,
  VALIDATION_ERROR: 400,
  INTERNAL_ERROR: 500,
  ACCOUNT_ALREADY_LINKED: 409,
};

export const ErrorBodySchema = z.object({
  code: z.enum(ERROR_CODES),
  message: z.string(),
  field: z.string().optional(), // populated for VALIDATION_ERROR
});

export type ErrorBody = z.infer<typeof ErrorBodySchema>;

export const ErrorEnvelopeSchema = z.object({
  success: z.literal(false),
  error: ErrorBodySchema,
});

export type ErrorEnvelope = z.infer<typeof ErrorEnvelopeSchema>;

export const successEnvelope = <T extends z.ZodTypeAny>(data: T) =>
  z.object({
    success: z.literal(true),
    data,
  });

export type SuccessEnvelope<T> = { success: true; data: T };
export type ResponseEnvelope<T> = SuccessEnvelope<T> | ErrorEnvelope;
