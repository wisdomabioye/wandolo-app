import { describe, expect, it, vi } from 'vitest';
import {
  createResendProvider,
  noopWaitlistProvider,
  submitWaitlist,
  waitlistProviderFromEnv,
  type WaitlistProvider,
} from './waitlist';

describe('submitWaitlist', () => {
  it('accepts + normalizes a valid email and forwards it to the provider', async () => {
    const seen: string[] = [];
    const provider: WaitlistProvider = {
      async addContact(email) {
        seen.push(email);
        return 'added';
      },
    };
    const result = await submitWaitlist({ email: '  Ada@Example.COM ' }, provider);
    expect(result).toEqual({ ok: true, status: 'added' });
    expect(seen).toEqual(['ada@example.com']); // trimmed + lowercased
  });

  it('rejects an invalid email without calling the provider', async () => {
    const provider: WaitlistProvider = { addContact: vi.fn() };
    const result = await submitWaitlist({ email: 'not-an-email' }, provider);
    expect(result.ok).toBe(false);
    expect(provider.addContact).not.toHaveBeenCalled();
  });

  it('surfaces a duplicate as idempotent success', async () => {
    const provider: WaitlistProvider = { async addContact() {
      return 'duplicate';
    } };
    expect(await submitWaitlist({ email: 'a@b.com' }, provider)).toEqual({
      ok: true,
      status: 'duplicate',
    });
  });
});

describe('createResendProvider', () => {
  function mockFetch(status: number) {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const fn = vi.fn(async (url: string | URL, init?: RequestInit) => {
      calls.push({ url: String(url), init });
      return new Response('{}', { status });
    });
    return { fetch: fn as unknown as typeof globalThis.fetch, calls };
  }

  it('POSTs to the audience contacts endpoint with the bearer key', async () => {
    const { fetch, calls } = mockFetch(201);
    const provider = createResendProvider({ apiKey: 'k', audienceId: 'aud1', fetch });
    expect(await provider.addContact('a@b.com')).toBe('added');
    expect(calls[0]!.url).toBe('https://api.resend.com/audiences/aud1/contacts');
    const headers = calls[0]!.init!.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer k');
    expect(JSON.parse(String(calls[0]!.init!.body))).toMatchObject({ email: 'a@b.com' });
  });

  it('treats 409/422 as duplicate', async () => {
    const p409 = createResendProvider({ apiKey: 'k', audienceId: 'a', fetch: mockFetch(409).fetch });
    expect(await p409.addContact('a@b.com')).toBe('duplicate');
    const p422 = createResendProvider({ apiKey: 'k', audienceId: 'a', fetch: mockFetch(422).fetch });
    expect(await p422.addContact('a@b.com')).toBe('duplicate');
  });

  it('throws on other non-OK statuses', async () => {
    const provider = createResendProvider({ apiKey: 'k', audienceId: 'a', fetch: mockFetch(500).fetch });
    await expect(provider.addContact('a@b.com')).rejects.toThrow(/500/);
  });
});

describe('waitlistProviderFromEnv', () => {
  it('returns the no-op provider when Resend env is absent', () => {
    expect(waitlistProviderFromEnv({})).toBe(noopWaitlistProvider);
    expect(waitlistProviderFromEnv({ RESEND_API_KEY: 'k' })).toBe(noopWaitlistProvider);
  });

  it('returns a Resend provider when fully configured', async () => {
    const fetch = vi.fn(async () => new Response('{}', { status: 201 })) as unknown as typeof globalThis.fetch;
    const provider = waitlistProviderFromEnv(
      { RESEND_API_KEY: 'k', RESEND_AUDIENCE_ID: 'aud' },
      fetch,
    );
    expect(provider).not.toBe(noopWaitlistProvider);
    await provider.addContact('a@b.com');
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
