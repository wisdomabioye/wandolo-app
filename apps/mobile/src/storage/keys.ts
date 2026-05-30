// Storage keys — single source of truth for MMKV + SecureStore keys. No
// literal string keys anywhere else in the codebase.
//
// Naming conventions diverge by store because expo-secure-store restricts
// keys to `[A-Za-z0-9._-]` (it throws on `:` — see SDK 55 docs at
// https://docs.expo.dev/versions/v55.0.0/sdk/securestore/#securestoresetitemasynckey-value-options):
//   - SECURE_KEYS use `secure.<entity>` (dot separator — SecureStore-safe).
//   - MMKV_KEYS use `<namespace>:<entity>` so MMKV stays browsable when
//     debugging via Flipper / MMKV dev tools (MMKV accepts any string).

export const MMKV_INSTANCE_ID = 'roamer-mmkv';

/** SecureStore keys (encrypted, never persisted in MMKV per Q-03).
 *  Values must match `/^[A-Za-z0-9._-]+$/` — SecureStore rejects other chars. */
export const SECURE_KEYS = {
  /** AES-256 encryption key for MMKV. Generated once on first launch. */
  mmkvEncryption: 'secure.mmkv-encryption-key',
  /** Roamer JWT — populated by C-05 once `/auth/anonymous` returns a token. */
  authToken: 'secure.auth-token',
  /** Stable per-install device id used as the anonymous `authProviderUid`. */
  anonymousDeviceId: 'secure.anonymous-device-id',
} as const;

/** MMKV keys (encrypted via SECURE_KEYS.mmkvEncryption). */
export const MMKV_KEYS = {
  /** Cached `user` object from `/auth/me`. */
  authUser: 'auth:user',
  /** Boolean: is the current session anonymous? */
  authIsAnonymous: 'auth:is-anonymous',
  /** Boolean: has the user completed the welcome / 4-screen onboarding? */
  onboardingComplete: 'ui:onboarding-complete',
  /** Theme override: `'light' | 'dark' | 'system'`. */
  themeMode: 'ui:theme-mode',
  /** Last app version the user saw (for changelog/what's-new dialogs). */
  lastSeenVersion: 'ui:last-seen-version',
  /** React Query cache (persisted via @tanstack/query-sync-storage-persister). */
  queryCache: 'cache:react-query',
  /** Per-trigger sign-in prompt dismissal record (D-10). JSON-encoded. */
  signInPromptDismissals: 'auth:signin-prompt-dismissals',
  /** Permission ask history (D-16). JSON-encoded record by permission kind. */
  permissionAskHistory: 'perm:ask-history',
  /** Cold-start session counter (D-16). Drives the ATT-after-3-sessions trigger. */
  sessionCount: 'session:launch-count',
  /** Recently viewed countries (F-07/F-09). JSON-encoded RecentCountry[]. */
  recentCountries: 'explore:recent-countries',
  /** Recent search queries (F-08). JSON-encoded string[]. */
  recentSearches: 'explore:recent-searches',
} as const;
