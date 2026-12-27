// Storage keys — single source of truth for MMKV + SecureStore keys. No
// literal string keys anywhere else in the codebase.
//
// Naming conventions diverge by store because expo-secure-store restricts
// keys to `[A-Za-z0-9._-]` (it throws on `:` — see SDK 55 docs at
// https://docs.expo.dev/versions/v55.0.0/sdk/securestore/#securestoresetitemasynckey-value-options):
//   - SECURE_KEYS use `secure.<entity>` (dot separator — SecureStore-safe).
//   - MMKV_KEYS use `<namespace>:<entity>` so MMKV stays browsable when
//     debugging via Flipper / MMKV dev tools (MMKV accepts any string).

export const MMKV_INSTANCE_ID = 'wandolo-mmkv';

/** SecureStore keys. Values must match `/^[A-Za-z0-9._-]+$/`. */
export const SECURE_KEYS = {
  /** AES-256 encryption key for MMKV. Generated once on first launch. */
  mmkvEncryption: 'secure.mmkv-encryption-key',
} as const;

/** MMKV keys (encrypted via SECURE_KEYS.mmkvEncryption). */
export const MMKV_KEYS = {
  /** The player's progress (`ProgressState`). The only user data there is. */
  progress: 'player:progress',
  /** A progress blob that failed to parse, kept rather than overwritten. */
  progressUnreadable: 'player:progress-unreadable',
  /** Latest downloaded content catalog. */
  catalog: 'content:catalog',
  /** `contentVersion` of the bundled snapshot when `catalog` was saved. */
  catalogBase: 'content:catalog-base',
  /** Boolean: has the user completed the welcome / 4-screen onboarding? */
  onboardingComplete: 'ui:onboarding-complete',
  /** Last app version the user saw (for changelog/what's-new dialogs). */
  lastSeenVersion: 'ui:last-seen-version',
  /** Recently viewed countries (F-07/F-09). JSON-encoded RecentCountry[]. */
  recentCountries: 'explore:recent-countries',
  /** Recent search queries (F-08). JSON-encoded string[]. */
  recentSearches: 'explore:recent-searches',
} as const;
