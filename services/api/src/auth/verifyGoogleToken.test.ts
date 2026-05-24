import type { LoginTicket, TokenPayload } from 'google-auth-library';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetEnvCache } from '../config/env.js';
import {
  _resetSharedClient,
  verifyGoogleToken,
  type OAuth2VerifierLike,
} from './verifyGoogleToken.js';

beforeEach(() => {
  // Three client IDs must be set for `requireGoogleClientIds` to pass.
  process.env.GOOGLE_IOS_CLIENT_ID = 'ios.apps.googleusercontent.com';
  process.env.GOOGLE_ANDROID_CLIENT_ID = 'android.apps.googleusercontent.com';
  process.env.GOOGLE_WEB_CLIENT_ID = 'web.apps.googleusercontent.com';
  resetEnvCache();
});

afterEach(() => {
  _resetSharedClient();
  resetEnvCache();
});

/** Build a stub OAuth2 verifier that returns a fixed payload. */
function stubVerifier(payload: TokenPayload | undefined): OAuth2VerifierLike {
  return {
    verifyIdToken: vi.fn(async () => ({ getPayload: () => payload } as unknown as LoginTicket)),
  };
}

describe('verifyGoogleToken', () => {
  it('returns the identity when the token is valid', async () => {
    const stub = stubVerifier({
      sub: 'google-uid-1',
      email: 'alice@example.com',
      email_verified: true,
      name: 'Alice',
      picture: 'https://x/avatar.png',
    } as TokenPayload);
    const id = await verifyGoogleToken('fake-token', stub);
    expect(id).toEqual({
      sub: 'google-uid-1',
      email: 'alice@example.com',
      emailVerified: true,
      name: 'Alice',
      picture: 'https://x/avatar.png',
    });
  });

  it('passes ALL THREE client IDs as the audience array', async () => {
    const verifySpy = vi.fn(async () => ({
      getPayload: () => ({ sub: 'x', email: 'x@y.z', email_verified: true }) as TokenPayload,
    } as unknown as LoginTicket));
    await verifyGoogleToken('fake', { verifyIdToken: verifySpy });
    expect(verifySpy).toHaveBeenCalledWith({
      idToken: 'fake',
      audience: [
        'ios.apps.googleusercontent.com',
        'android.apps.googleusercontent.com',
        'web.apps.googleusercontent.com',
      ],
    });
  });

  it('treats missing emailVerified as false', async () => {
    const stub = stubVerifier({
      sub: 'g-1',
      email: 'x@y.z',
      // no email_verified
    } as TokenPayload);
    const id = await verifyGoogleToken('fake', stub);
    expect(id.emailVerified).toBe(false);
  });

  it('returns null for missing name / picture (optional Google fields)', async () => {
    const stub = stubVerifier({
      sub: 'g-1',
      email: 'x@y.z',
      email_verified: true,
    } as TokenPayload);
    const id = await verifyGoogleToken('fake', stub);
    expect(id.name).toBeNull();
    expect(id.picture).toBeNull();
  });

  it('throws when the verifier returns no payload', async () => {
    const stub = stubVerifier(undefined);
    await expect(verifyGoogleToken('fake', stub)).rejects.toThrow(/no payload/);
  });

  it('throws when sub is missing', async () => {
    const stub = stubVerifier({ email: 'x@y.z' } as TokenPayload);
    await expect(verifyGoogleToken('fake', stub)).rejects.toThrow(/sub claim/);
  });

  it('throws when email is missing', async () => {
    const stub = stubVerifier({ sub: 'g-1' } as TokenPayload);
    await expect(verifyGoogleToken('fake', stub)).rejects.toThrow(/email claim/);
  });

  it('throws when env client IDs are not configured', async () => {
    delete process.env.GOOGLE_ANDROID_CLIENT_ID;
    resetEnvCache();
    const stub = stubVerifier({ sub: 'g-1', email: 'x@y.z' } as TokenPayload);
    await expect(verifyGoogleToken('fake', stub)).rejects.toThrow(/GOOGLE_ANDROID_CLIENT_ID/);
  });
});
