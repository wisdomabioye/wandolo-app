import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as AppleAuthentication from 'expo-apple-authentication';
import { AppleSignInError, isAppleAvailable, signInWithApple } from './apple';

beforeEach(() => {
  vi.clearAllMocks();
});

describe('isAppleAvailable', () => {
  it('returns true when the native module reports availability', async () => {
    vi.mocked(AppleAuthentication.isAvailableAsync).mockResolvedValueOnce(true);
    expect(await isAppleAvailable()).toBe(true);
  });

  it('returns false when not available', async () => {
    vi.mocked(AppleAuthentication.isAvailableAsync).mockResolvedValueOnce(false);
    expect(await isAppleAvailable()).toBe(false);
  });

  it('returns false on probe error (treat as unavailable)', async () => {
    vi.mocked(AppleAuthentication.isAvailableAsync).mockRejectedValueOnce(
      new Error('not on iOS'),
    );
    expect(await isAppleAvailable()).toBe(false);
  });
});

describe('signInWithApple — success paths', () => {
  it('returns idToken + composed fullName when both present', async () => {
    vi.mocked(AppleAuthentication.signInAsync).mockResolvedValueOnce({
      identityToken: 'real-apple-token',
      fullName: { givenName: 'Alice', familyName: 'Cooper' },
    } as never);
    const result = await signInWithApple();
    expect(result.idToken).toBe('real-apple-token');
    expect(result.fullName).toBe('Alice Cooper');
  });

  it('returns fullName=null when Apple omits name (second sign-in)', async () => {
    vi.mocked(AppleAuthentication.signInAsync).mockResolvedValueOnce({
      identityToken: 'token',
      fullName: null,
    } as never);
    expect((await signInWithApple()).fullName).toBeNull();
  });

  it('handles partial fullName (only givenName)', async () => {
    vi.mocked(AppleAuthentication.signInAsync).mockResolvedValueOnce({
      identityToken: 't',
      fullName: { givenName: 'Alice', familyName: null },
    } as never);
    expect((await signInWithApple()).fullName).toBe('Alice');
  });

  it('returns fullName=null when both name parts are empty/null', async () => {
    vi.mocked(AppleAuthentication.signInAsync).mockResolvedValueOnce({
      identityToken: 't',
      fullName: { givenName: null, familyName: '' },
    } as never);
    expect((await signInWithApple()).fullName).toBeNull();
  });
});

describe('signInWithApple — error mapping', () => {
  it('maps ERR_REQUEST_CANCELED to reason="cancelled"', async () => {
    vi.mocked(AppleAuthentication.signInAsync).mockRejectedValueOnce({
      code: 'ERR_REQUEST_CANCELED',
      message: 'cancel',
    });
    await expect(signInWithApple()).rejects.toMatchObject({ reason: 'cancelled' });
  });

  it('maps ERR_APPLE_AUTHENTICATION_UNAVAILABLE to reason="unavailable"', async () => {
    vi.mocked(AppleAuthentication.signInAsync).mockRejectedValueOnce({
      code: 'ERR_APPLE_AUTHENTICATION_UNAVAILABLE',
      message: 'na',
    });
    await expect(signInWithApple()).rejects.toMatchObject({ reason: 'unavailable' });
  });

  it('maps unknown errors to reason="unknown"', async () => {
    vi.mocked(AppleAuthentication.signInAsync).mockRejectedValueOnce(new Error('oops'));
    await expect(signInWithApple()).rejects.toBeInstanceOf(AppleSignInError);
  });

  it('throws no_id_token when identityToken is missing', async () => {
    vi.mocked(AppleAuthentication.signInAsync).mockResolvedValueOnce({
      identityToken: null,
      fullName: null,
    } as never);
    await expect(signInWithApple()).rejects.toMatchObject({ reason: 'no_id_token' });
  });
});
