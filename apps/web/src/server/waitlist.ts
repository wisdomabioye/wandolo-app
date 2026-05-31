// N-05 — waitlist submit logic. Server-only (consumed by the Vercel
// serverless handler `/api/waitlist`, never imported by client code). The
// provider is injected + env-guarded so this is fully unit-testable and
// degrades to a no-op when Resend isn't configured.

import {
  WaitlistSubmitRequestSchema,
  type WaitlistSubmitResponse,
} from '@wandolo/shared';

export type WaitlistStatus = WaitlistSubmitResponse['status'];

export interface WaitlistProvider {
  /** Idempotent: returns `duplicate` if the email is already subscribed. */
  addContact(email: string): Promise<WaitlistStatus>;
}

/** Used when Resend isn't configured — accepts the email but persists nothing. */
export const noopWaitlistProvider: WaitlistProvider = {
  async addContact() {
    return 'added';
  },
};

export interface ResendConfig {
  apiKey: string;
  audienceId: string;
  fetch?: typeof globalThis.fetch;
}

/** Resend Audiences contact provider. */
export function createResendProvider(cfg: ResendConfig): WaitlistProvider {
  const doFetch = cfg.fetch ?? globalThis.fetch;
  return {
    async addContact(email) {
      const res = await doFetch(`https://api.resend.com/audiences/${cfg.audienceId}/contacts`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, unsubscribed: false }),
      });
      if (res.ok) return 'added';
      // Resend returns 409/422 when the contact already exists — treat as
      // idempotent success, not an error.
      if (res.status === 409 || res.status === 422) return 'duplicate';
      throw new Error(`Resend responded ${res.status}`);
    },
  };
}

export interface WaitlistEnv {
  RESEND_API_KEY?: string;
  RESEND_AUDIENCE_ID?: string;
}

/** Pick the provider from env: Resend when fully configured, else no-op. */
export function waitlistProviderFromEnv(
  env: WaitlistEnv,
  fetch?: typeof globalThis.fetch,
): WaitlistProvider {
  if (env.RESEND_API_KEY && env.RESEND_AUDIENCE_ID) {
    return createResendProvider({
      apiKey: env.RESEND_API_KEY,
      audienceId: env.RESEND_AUDIENCE_ID,
      fetch,
    });
  }
  return noopWaitlistProvider;
}

export type WaitlistResult =
  | { ok: true; status: WaitlistStatus }
  | { ok: false; error: string };

/**
 * Validate the request body and forward a valid email to the provider.
 *
 * Error model (intentional): a bad request returns `{ ok: false }` so the
 * handler maps it to a 4xx; a provider/infra failure (e.g. Resend 5xx) REJECTS
 * so the handler maps it to a 5xx + the error reporter sees it. Don't swallow
 * provider errors into `{ ok: false }` — that would hide outages as 4xx.
 */
export async function submitWaitlist(
  rawBody: unknown,
  provider: WaitlistProvider,
): Promise<WaitlistResult> {
  const parsed = WaitlistSubmitRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid request' };
  }
  const status = await provider.addContact(parsed.data.email);
  return { ok: true, status };
}
