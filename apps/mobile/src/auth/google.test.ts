import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  GoogleSignin,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import {
  configureGoogleSignIn,
  GoogleSignInError,
  signInWithGoogle,
  signOutFromGoogle,
} from './google';

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('configureGoogleSignIn', () => {
  it('forwards iosClientId + webClientId to the native SDK', () => {
    configureGoogleSignIn('ios.test', 'web.test');
    expect(GoogleSignin.configure).toHaveBeenCalledWith({
      iosClientId: 'ios.test',
      webClientId: 'web.test',
    });
  });

  it('passes undefined when client ids are missing (env not yet filled)', () => {
    configureGoogleSignIn(undefined, undefined);
    expect(GoogleSignin.configure).toHaveBeenCalledWith({
      iosClientId: undefined,
      webClientId: undefined,
    });
  });
});

describe('signInWithGoogle — success', () => {
  it('returns the idToken from a successful response', async () => {
    vi.mocked(GoogleSignin.signIn).mockResolvedValueOnce({
      type: 'success',
      data: { idToken: 'real-id-token' },
    } as never);
    expect(await signInWithGoogle()).toBe('real-id-token');
  });

  it('checks Play Services availability first', async () => {
    await signInWithGoogle();
    expect(GoogleSignin.hasPlayServices).toHaveBeenCalled();
  });
});

describe('signInWithGoogle — error mapping', () => {
  it('maps cancelled type response to reason="cancelled"', async () => {
    vi.mocked(GoogleSignin.signIn).mockResolvedValueOnce({
      type: 'cancelled',
    } as never);
    await expect(signInWithGoogle()).rejects.toMatchObject({
      reason: 'cancelled',
    });
  });

  it('maps SIGN_IN_CANCELLED code error to reason="cancelled"', async () => {
    vi.mocked(GoogleSignin.signIn).mockRejectedValueOnce({
      code: statusCodes.SIGN_IN_CANCELLED,
      message: 'cancel',
    });
    await expect(signInWithGoogle()).rejects.toMatchObject({ reason: 'cancelled' });
  });

  it('maps IN_PROGRESS code error to reason="in_progress"', async () => {
    vi.mocked(GoogleSignin.signIn).mockRejectedValueOnce({
      code: statusCodes.IN_PROGRESS,
      message: 'in progress',
    });
    await expect(signInWithGoogle()).rejects.toMatchObject({ reason: 'in_progress' });
  });

  it('maps PLAY_SERVICES_NOT_AVAILABLE to reason="play_services_unavailable"', async () => {
    vi.mocked(GoogleSignin.signIn).mockRejectedValueOnce({
      code: statusCodes.PLAY_SERVICES_NOT_AVAILABLE,
      message: 'no Play',
    });
    await expect(signInWithGoogle()).rejects.toMatchObject({
      reason: 'play_services_unavailable',
    });
  });

  it('maps unknown status codes to reason="unknown"', async () => {
    vi.mocked(GoogleSignin.signIn).mockRejectedValueOnce({
      code: 'SOMETHING_ELSE',
      message: 'mystery',
    });
    await expect(signInWithGoogle()).rejects.toMatchObject({
      reason: 'unknown',
      message: 'mystery',
    });
  });

  it('throws no_id_token when Google succeeds without a token', async () => {
    vi.mocked(GoogleSignin.signIn).mockResolvedValueOnce({
      type: 'success',
      data: { idToken: null },
    } as never);
    await expect(signInWithGoogle()).rejects.toMatchObject({ reason: 'no_id_token' });
  });

  it('wraps a generic Error in reason="unknown"', async () => {
    vi.mocked(GoogleSignin.signIn).mockRejectedValueOnce(new Error('boom'));
    await expect(signInWithGoogle()).rejects.toBeInstanceOf(GoogleSignInError);
  });
});

describe('signOutFromGoogle', () => {
  it('calls GoogleSignin.signOut', async () => {
    await signOutFromGoogle();
    expect(GoogleSignin.signOut).toHaveBeenCalled();
  });

  it('swallows sign-out errors (non-fatal)', async () => {
    vi.mocked(GoogleSignin.signOut).mockRejectedValueOnce(new Error('offline'));
    await expect(signOutFromGoogle()).resolves.toBeUndefined();
  });
});
