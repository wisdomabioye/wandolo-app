import { generateKeyPair, SignJWT, exportJWK } from 'jose';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { resetEnvCache } from '../config/env.js';
import {
  _narrowAppleClaims,
  _resetSharedKeySet,
  verifyAppleToken,
} from './verifyAppleToken.js';

// Apple's documented issuer.
const APPLE_ISSUER = 'https://appleid.apple.com';
// Wandolo's Apple Service ID (configured for tests).
const TEST_SERVICE_ID = 'app.wandolo.signin';

// Fake PEM private key for the env loader to accept the config block.
// `verifyAppleToken` reads APPLE_SERVICE_ID; the private key is unused at
// verification time (it's for our outbound Apple POSTs, not inbound verify).
const FAKE_PEM = '-----BEGIN PRIVATE KEY-----\nfakekey\n-----END PRIVATE KEY-----\n';

beforeEach(() => {
  process.env.APPLE_TEAM_ID = 'AAAA1234';
  process.env.APPLE_SERVICE_ID = TEST_SERVICE_ID;
  process.env.APPLE_KEY_ID = 'KEY1234567';
  process.env.APPLE_PRIVATE_KEY_BASE64 = Buffer.from(FAKE_PEM).toString('base64');
  resetEnvCache();
});

afterEach(() => {
  _resetSharedKeySet();
  resetEnvCache();
});

/**
 * Sign a fake Apple token with an ephemeral key. The returned `keyResolver`
 * passes the corresponding public JWK back to `jwtVerify` so the signature
 * check passes — same shape as `createRemoteJWKSet` would return.
 */
async function fakeAppleToken(claims: Record<string, unknown> = {}): Promise<{
  token: string;
  resolver: Parameters<typeof verifyAppleToken>[1];
}> {
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const payload: Record<string, unknown> = {
    sub: claims.sub ?? 'apple-uid-1',
    ...claims,
  };
  delete payload.iss;
  delete payload.aud;
  const token = await new SignJWT(payload)
    .setProtectedHeader({ alg: 'RS256' })
    .setIssuer(typeof claims.iss === 'string' ? claims.iss : APPLE_ISSUER)
    .setAudience(typeof claims.aud === 'string' ? claims.aud : TEST_SERVICE_ID)
    .setIssuedAt()
    .setExpirationTime('10m')
    .sign(privateKey);
  // jwtVerify accepts a static key OR a key-resolver function. We return
  // the static key — works for any kid/alg combination in the test.
  const resolver = (async () => publicKey) as Parameters<typeof verifyAppleToken>[1];
  // Touch exportJWK to ensure tree-shaking doesn't drop it (unused symbol guard).
  void exportJWK;
  return { token, resolver };
}

describe('verifyAppleToken', () => {
  it('accepts a valid Apple-shaped token', async () => {
    const { token, resolver } = await fakeAppleToken({
      sub: 'apple-uid-x',
      email: 'user@privaterelay.appleid.com',
      email_verified: 'true',
    });
    const id = await verifyAppleToken(token, resolver);
    expect(id.sub).toBe('apple-uid-x');
    expect(id.email).toBe('user@privaterelay.appleid.com');
    expect(id.emailVerified).toBe(true);
  });

  it('treats email_verified as true when it is the boolean true', async () => {
    const { token, resolver } = await fakeAppleToken({
      sub: 'apple-uid',
      email: 'a@b.com',
      email_verified: true,
    });
    expect((await verifyAppleToken(token, resolver)).emailVerified).toBe(true);
  });

  it('treats email_verified as false when missing or "false"', async () => {
    const { token: t1, resolver: r1 } = await fakeAppleToken({
      sub: 'a',
      email: 'a@b.com',
      email_verified: 'false',
    });
    expect((await verifyAppleToken(t1, r1)).emailVerified).toBe(false);

    const { token: t2, resolver: r2 } = await fakeAppleToken({ sub: 'a', email: 'a@b.com' });
    expect((await verifyAppleToken(t2, r2)).emailVerified).toBe(false);
  });

  it('returns null email when Apple did not include one', async () => {
    const { token, resolver } = await fakeAppleToken({ sub: 'a' });
    expect((await verifyAppleToken(token, resolver)).email).toBeNull();
  });

  it('rejects a token with the wrong issuer', async () => {
    const { token, resolver } = await fakeAppleToken({
      sub: 'a',
      email: 'a@b.com',
      iss: 'https://attacker.example.com',
    });
    await expect(verifyAppleToken(token, resolver)).rejects.toThrow();
  });

  it('rejects a token with the wrong audience', async () => {
    const { token, resolver } = await fakeAppleToken({
      sub: 'a',
      email: 'a@b.com',
      aud: 'app.attacker.signin',
    });
    await expect(verifyAppleToken(token, resolver)).rejects.toThrow();
  });

  it('rejects when APPLE_SERVICE_ID is unconfigured', async () => {
    delete process.env.APPLE_SERVICE_ID;
    resetEnvCache();
    const { token, resolver } = await fakeAppleToken({ sub: 'a', email: 'a@b.com' });
    await expect(verifyAppleToken(token, resolver)).rejects.toThrow(/APPLE_SERVICE_ID/);
  });
});

describe('_narrowAppleClaims (direct)', () => {
  it('rejects empty-string sub', () => {
    expect(() => _narrowAppleClaims({ sub: '' })).toThrow(/sub claim/);
  });

  it('rejects non-string sub', () => {
    expect(() => _narrowAppleClaims({ sub: 12345 } as never)).toThrow(/sub claim/);
  });
});
