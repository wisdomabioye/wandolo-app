// Unit tests for the provider-switching wrapper. Real verifier stubs;
// no DB, no Fastify.

import { generateKeyPair, SignJWT } from 'jose';
import type { LoginTicket, TokenPayload } from 'google-auth-library';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetEnvCache } from '../../config/env.js';
import { _resetSharedClient } from '../../auth/verifyGoogleToken.js';
import { _resetSharedKeySet } from '../../auth/verifyAppleToken.js';
import { verifyOAuthIdToken, type VerifyDeps } from './verifyOAuthIdToken.js';

const APPLE_ISSUER = 'https://appleid.apple.com';
const TEST_SERVICE_ID = 'app.wandolo.signin';
const FAKE_PEM = '-----BEGIN PRIVATE KEY-----\nfake\n-----END PRIVATE KEY-----\n';

beforeEach(() => {
  process.env.GOOGLE_IOS_CLIENT_ID = 'ios.test';
  process.env.GOOGLE_ANDROID_CLIENT_ID = 'android.test';
  process.env.GOOGLE_WEB_CLIENT_ID = 'web.test';
  process.env.APPLE_TEAM_ID = 'AAAA1234';
  process.env.APPLE_SERVICE_ID = TEST_SERVICE_ID;
  process.env.APPLE_KEY_ID = 'KEY1234567';
  process.env.APPLE_PRIVATE_KEY_BASE64 = Buffer.from(FAKE_PEM).toString('base64');
  resetEnvCache();
});

afterEach(() => {
  _resetSharedClient();
  _resetSharedKeySet();
  resetEnvCache();
});

describe('verifyOAuthIdToken — google branch', () => {
  it('normalizes Google payload into the OAuthIdentity shape', async () => {
    const stub = {
      verifyIdToken: vi.fn(async () => ({
        getPayload: () => ({
          sub: 'g-1',
          email: 'a@b.com',
          email_verified: true,
          name: 'Alice',
          picture: 'https://x/a.png',
        }) as TokenPayload,
      } as unknown as LoginTicket)),
    };
    const id = await verifyOAuthIdToken('google', 'token', { google: stub });
    expect(id).toEqual({
      providerUid: 'g-1',
      email: 'a@b.com',
      displayName: 'Alice',
      avatarUrl: 'https://x/a.png',
    });
  });

  it('sets email to null when Google says emailVerified=false', async () => {
    const stub = {
      verifyIdToken: vi.fn(async () => ({
        getPayload: () => ({
          sub: 'g-1',
          email: 'unverified@b.com',
          email_verified: false,
        }) as TokenPayload,
      } as unknown as LoginTicket)),
    };
    const id = await verifyOAuthIdToken('google', 'token', { google: stub });
    expect(id.email).toBeNull();
  });
});

describe('verifyOAuthIdToken — apple branch', () => {
  async function makeAppleToken(claims: Record<string, unknown> = {}) {
    const { publicKey, privateKey } = await generateKeyPair('RS256');
    const payload: Record<string, unknown> = { sub: 'apple-1', ...claims };
    delete payload.iss;
    delete payload.aud;
    const token = await new SignJWT(payload)
      .setProtectedHeader({ alg: 'RS256' })
      .setIssuer(typeof claims.iss === 'string' ? claims.iss : APPLE_ISSUER)
      .setAudience(typeof claims.aud === 'string' ? claims.aud : TEST_SERVICE_ID)
      .setIssuedAt()
      .setExpirationTime('10m')
      .sign(privateKey);
    const resolver: NonNullable<VerifyDeps['apple']> = (async () => publicKey) as never;
    return { token, resolver };
  }

  it('normalizes Apple payload (displayName + avatarUrl always null)', async () => {
    const { token, resolver } = await makeAppleToken({
      sub: 'apple-uid',
      email: 'user@privaterelay.appleid.com',
      email_verified: 'true',
    });
    const id = await verifyOAuthIdToken('apple', token, { apple: resolver });
    expect(id).toEqual({
      providerUid: 'apple-uid',
      email: 'user@privaterelay.appleid.com',
      displayName: null,
      avatarUrl: null,
    });
  });

  it('drops Apple email when emailVerified is false', async () => {
    const { token, resolver } = await makeAppleToken({
      sub: 'apple-uid',
      email: 'u@x.com',
      email_verified: 'false',
    });
    expect((await verifyOAuthIdToken('apple', token, { apple: resolver })).email).toBeNull();
  });
});
