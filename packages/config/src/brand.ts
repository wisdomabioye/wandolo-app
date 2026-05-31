// Brand constants for Wandolo. Single source of truth — all consumers
// (mobile / api / web / admin) MUST import from `@wandolo/config/brand`
// instead of hardcoding any of these strings.
//
// Adding a new brand-level static value? Add it here, not inline at the
// call site. Per the no-hardcoding workflow rule.

export const BRAND = {
  /** Human-readable app name. Shown in UI, store listings, emails. */
  appName: 'Wandolo',

  /** iOS bundle identifier and Android application id (must match). */
  appId: 'app.wandolo.mobile',

  /** Apex web domain. The `apps/web` marketing + legal pages live here. */
  webDomain: 'wandolo.com',

  /**
   * Public API host — for marketing copy, OpenAPI docs, share text.
   *
   * **NOT the runtime API base URL.** Mobile reads `EXPO_PUBLIC_API_URL`
   * (env-switched dev/staging/prod) for actual HTTP calls. Use this
   * constant only where the production-public domain string is what you
   * want to *display*.
   */
  apiDomain: 'api.wandolo.com',

  /** Admin UI host. Per session-3 directive, admin lives in `apps/admin`, not under `apps/web`. */
  adminDomain: 'admin.wandolo.com',

  /** Support inbox. Used in legal pages, error toasts, store listings. */
  supportEmail: 'support@wandolo.com',

  /** Store URLs — filled when listings exist (S-06). Placeholder safe to ship pre-launch. */
  appStoreUrl: 'https://apps.apple.com/app/wandolo/id0000000000',
  playStoreUrl: 'https://play.google.com/store/apps/details?id=app.wandolo.mobile',

  /** Social handles — used in marketing + footer + share copy. */
  social: {
    twitter: '@wandolo',
    instagram: '@wandolo',
  },

  /** Deep-link URL scheme (matches mobile `app.json` "scheme"). */
  deepLinkScheme: 'wandolo',
} as const;

export type BrandConfig = typeof BRAND;

// ─── Derived helpers ────────────────────────────────────────────────────────
// Common compositions live alongside the constants so callers never
// reconstruct domain URLs by hand.

/** `https://<domain>` form for any of the domain fields. */
export function url(domain: string): string {
  return `https://${domain}`;
}

/** Build a public web URL for a path on the marketing domain. */
export function webUrl(path = ''): string {
  const trimmed = path.startsWith('/') ? path : `/${path}`;
  return `${url(BRAND.webDomain)}${path === '' ? '' : trimmed}`;
}

/** Build an API URL for a path. */
export function apiUrl(path = ''): string {
  const trimmed = path.startsWith('/') ? path : `/${path}`;
  return `${url(BRAND.apiDomain)}${path === '' ? '' : trimmed}`;
}

/** Build a deep link, e.g. `deepLink('share/country/NG')` → `wandolo://share/country/NG`. */
export function deepLink(path: string): string {
  const trimmed = path.startsWith('/') ? path.slice(1) : path;
  return `${BRAND.deepLinkScheme}://${trimmed}`;
}
