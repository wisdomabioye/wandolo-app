// Apple Sign-In wrapper. Per ADR-0002 + C-07 spec.
//
// Two responsibilities:
//   1. signInWithApple() — open the native Apple sheet, return idToken
//      AND the first-time fullName (Apple sends it ONCE per client).
//   2. isAppleAvailable() — only show the "Continue with Apple" button
//      when the platform supports it (iOS 13+, currently no Android web flow
//      shipping). Required by App Store 4.8.
//
// Token verification + user mutation lives in linkOrLogin (shared with C-06).

import * as AppleAuthentication from 'expo-apple-authentication';

export class AppleSignInError extends Error {
  readonly reason: 'cancelled' | 'unavailable' | 'no_id_token' | 'unknown';
  constructor(reason: AppleSignInError['reason'], message: string) {
    super(message);
    this.reason = reason;
  }
}

export interface AppleSignInResult {
  idToken: string;
  /** Apple includes givenName/familyName ONLY on the FIRST sign-in for a
   *  client. Forward immediately to /auth/upgrade or store; later calls
   *  return null and there's no way to retrieve it. */
  fullName: string | null;
}

export async function isAppleAvailable(): Promise<boolean> {
  try {
    return await AppleAuthentication.isAvailableAsync();
  } catch {
    return false;
  }
}

export async function signInWithApple(): Promise<AppleSignInResult> {
  let credential: AppleAuthentication.AppleAuthenticationCredential;
  try {
    credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
    });
  } catch (err) {
    // `ERR_REQUEST_CANCELED` is Apple's documented cancellation code.
    if (
      typeof err === 'object' &&
      err !== null &&
      (err as { code?: string }).code === 'ERR_REQUEST_CANCELED'
    ) {
      throw new AppleSignInError('cancelled', 'Apple sign-in was cancelled');
    }
    if ((err as { code?: string }).code === 'ERR_APPLE_AUTHENTICATION_UNAVAILABLE') {
      throw new AppleSignInError(
        'unavailable',
        'Sign In with Apple is not available on this device',
      );
    }
    throw new AppleSignInError(
      'unknown',
      err instanceof Error ? err.message : 'Apple sign-in failed',
    );
  }

  if (!credential.identityToken) {
    throw new AppleSignInError('no_id_token', 'No identity token returned by Apple');
  }
  return {
    idToken: credential.identityToken,
    fullName: composeFullName(credential.fullName),
  };
}

function composeFullName(
  name: AppleAuthentication.AppleAuthenticationCredential['fullName'],
): string | null {
  if (!name) return null;
  const parts = [name.givenName, name.familyName].filter(
    (p): p is string => typeof p === 'string' && p.length > 0,
  );
  return parts.length > 0 ? parts.join(' ') : null;
}
