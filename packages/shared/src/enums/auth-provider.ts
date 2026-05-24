// AUTH_PROVIDERS — the values the `users.authProvider` text column accepts
// in V1. The DB column is intentionally free `text` (per B-02) so future
// providers don't require a migration, but route handlers MUST validate
// against this list to prevent garbage being persisted.
//
// Per ADR-0002.

export const AUTH_PROVIDERS = ['anonymous', 'google', 'apple'] as const;

export type AuthProvider = (typeof AUTH_PROVIDERS)[number];

/** Named constants — use these instead of magic strings or index lookups. */
export const ANONYMOUS_PROVIDER: AuthProvider = 'anonymous';
export const GOOGLE_PROVIDER: AuthProvider = 'google';
export const APPLE_PROVIDER: AuthProvider = 'apple';

/** The subset that requires an OAuth ID token (excludes anonymous). */
export const OAUTH_AUTH_PROVIDERS = [GOOGLE_PROVIDER, APPLE_PROVIDER] as const;

export type OAuthProvider = (typeof OAUTH_AUTH_PROVIDERS)[number];
