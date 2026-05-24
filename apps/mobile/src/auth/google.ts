// Google Sign-In wrapper. Per ADR-0002 + C-06 spec. Mirrors the 5star
// pattern (`/home/abioye/5star/apps/mobile/lib/auth.ts`).
//
// Three responsibilities:
//   1. Configure the native module with our OAuth client IDs (once at app start).
//   2. signInWithGoogle() — open the native Google sheet, return the ID token.
//   3. Map provider-specific errors to a clean set the UI can branch on.

import {
  GoogleSignin,
  statusCodes,
  isErrorWithCode,
  isSuccessResponse,
} from '@react-native-google-signin/google-signin';

/** UI-friendly error shape — no raw status-code numbers leak out. */
export class GoogleSignInError extends Error {
  readonly reason:
    | 'cancelled'
    | 'in_progress'
    | 'play_services_unavailable'
    | 'no_id_token'
    | 'unknown';
  constructor(reason: GoogleSignInError['reason'], message: string) {
    super(message);
    this.reason = reason;
  }
}

/** Configure the native SDK. Call once at app startup before any signIn. */
export function configureGoogleSignIn(
  iosClientId: string | undefined,
  webClientId: string | undefined,
): void {
  GoogleSignin.configure({
    // iOS uses iosClientId; Android picks up the client id from the SHA-1
    // configured in Google Cloud Console (not passed here). Web uses webClientId.
    iosClientId,
    webClientId,
  });
}

/** Open the Google sheet and return the ID token. Throws GoogleSignInError. */
export async function signInWithGoogle(): Promise<string> {
  try {
    await GoogleSignin.hasPlayServices();
    const response = await GoogleSignin.signIn();
    if (!isSuccessResponse(response)) {
      throw new GoogleSignInError('cancelled', 'Google sign-in was cancelled');
    }
    const { idToken } = response.data;
    if (!idToken) {
      throw new GoogleSignInError('no_id_token', 'No ID token returned by Google');
    }
    return idToken;
  } catch (err) {
    if (err instanceof GoogleSignInError) throw err;
    if (isErrorWithCode(err)) {
      switch (err.code) {
        case statusCodes.SIGN_IN_CANCELLED:
          throw new GoogleSignInError('cancelled', 'Google sign-in was cancelled');
        case statusCodes.IN_PROGRESS:
          throw new GoogleSignInError('in_progress', 'A sign-in is already in progress');
        case statusCodes.PLAY_SERVICES_NOT_AVAILABLE:
          throw new GoogleSignInError(
            'play_services_unavailable',
            'Google Play Services not available on this device',
          );
        default:
          throw new GoogleSignInError('unknown', err.message || 'Google sign-in failed');
      }
    }
    throw new GoogleSignInError(
      'unknown',
      err instanceof Error ? err.message : 'Google sign-in failed',
    );
  }
}

/** Sign out from Google (clears the native sign-in state). Idempotent. */
export async function signOutFromGoogle(): Promise<void> {
  try {
    await GoogleSignin.signOut();
  } catch {
    // Sign-out failures are non-fatal: the user is logging out anyway.
  }
}
