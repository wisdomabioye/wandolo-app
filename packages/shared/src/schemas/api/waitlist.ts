// N-05 — waitlist email capture contract. Shared so the web form validates
// client-side and the serverless handler re-validates server-side.

import { z } from 'zod';

export const WAITLIST_PATHS = {
  /** Vercel serverless function. */
  submit: '/api/waitlist',
} as const;

export const WaitlistSubmitRequestSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  /** UTM attribution passthrough (N-05). */
  utm: z.record(z.string()).optional(),
});
export type WaitlistSubmitRequest = z.infer<typeof WaitlistSubmitRequestSchema>;

export const WaitlistSubmitResponseSchema = z.object({
  /** `duplicate` keeps re-submitting the same email idempotent (not an error). */
  status: z.enum(['added', 'duplicate']),
});
export type WaitlistSubmitResponse = z.infer<typeof WaitlistSubmitResponseSchema>;
