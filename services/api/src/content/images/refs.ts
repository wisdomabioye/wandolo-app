// E-09 — pure helpers for the key-based image model.
//
// Content YAML stores R2 images as KEYS (e.g. `countries/ng/hero.jpg`), so the
// CDN domain lives in exactly one place: `R2_PUBLIC_URL`. The flag is the lone
// exception — it's a full external URL (flagcdn). `resolveImageUrl` turns keys
// into full URLs at seed time; `collectImageKeys` lists the keys E-09 uploads.

import type { CountryContent } from '@wandolo/shared';

const EXT_TO_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  gif: 'image/gif',
  avif: 'image/avif',
};

/** MIME type for an object key, by extension. Falls back to octet-stream. */
export function contentTypeForKey(key: string): string {
  const ext = key.split('.').pop()?.toLowerCase() ?? '';
  return EXT_TO_MIME[ext] ?? 'application/octet-stream';
}

/** A value that is already a full URL (http/https) — e.g. the external flag —
 *  rather than an R2 object key. */
export function isExternalUrl(value: string): boolean {
  return /^https?:\/\//i.test(value);
}

/** Resolve an image value to a full URL. Full URLs (the flag) pass through; a
 *  key becomes `${base}/${key}`. With no base set, a key is left relative
 *  (unresolved) so seeding still succeeds before R2 is wired up. */
export function resolveImageUrl(value: string, base: string): string {
  if (!value) return value; // nothing to resolve — never synthesise a bare `${base}/`
  if (isExternalUrl(value)) return value;
  if (!base) return value;
  return `${base.replace(/\/+$/, '')}/${value.replace(/^\/+/, '')}`;
}

/** Every image-bearing value in a country (flag, hero, map, gallery, landmarks,
 *  facts-with-image). */
function imageValues(country: CountryContent): string[] {
  const values: string[] = [country.flagUrl, country.heroImageUrl];
  if (country.mapImageUrl) values.push(country.mapImageUrl);
  for (const g of country.gallery) values.push(g.url);
  for (const l of country.culture.landmarks) values.push(l.imageUrl);
  for (const f of country.facts) {
    if (f.imageUrl) values.push(f.imageUrl);
  }
  return values;
}

/** R2 object keys for a country: the image values that are keys (not external
 *  URLs like the flag), de-duplicated. These are exactly what E-09 uploads. */
export function collectImageKeys(country: CountryContent): string[] {
  const seen = new Set<string>();
  const keys: string[] = [];
  for (const value of imageValues(country)) {
    if (!isExternalUrl(value) && !seen.has(value)) {
      seen.add(value);
      keys.push(value);
    }
  }
  return keys;
}

/** Resolve a loaded country YAML's key-based image fields to full URLs using
 *  `base` (R2_PUBLIC_URL). External URLs (flag) and absent fields pass through.
 *  Operates on the raw parsed object so it composes with the seed's existing
 *  unknown→Zod validation boundary; a no-op for already-full URLs. */
export function resolveCountryImageUrls(row: unknown, base: string): unknown {
  if (!row || typeof row !== 'object') return row;
  const r = { ...(row as Record<string, unknown>) };
  const res = (v: unknown): unknown => (typeof v === 'string' ? resolveImageUrl(v, base) : v);

  r.flagUrl = res(r.flagUrl);
  r.heroImageUrl = res(r.heroImageUrl);
  r.mapImageUrl = res(r.mapImageUrl);

  if (Array.isArray(r.gallery)) {
    r.gallery = r.gallery.map((g) =>
      g && typeof g === 'object'
        ? { ...(g as Record<string, unknown>), url: res((g as Record<string, unknown>).url) }
        : g,
    );
  }
  if (r.culture && typeof r.culture === 'object') {
    const culture = r.culture as Record<string, unknown>;
    if (Array.isArray(culture.landmarks)) {
      r.culture = {
        ...culture,
        landmarks: culture.landmarks.map((l) =>
          l && typeof l === 'object'
            ? { ...(l as Record<string, unknown>), imageUrl: res((l as Record<string, unknown>).imageUrl) }
            : l,
        ),
      };
    }
  }
  if (Array.isArray(r.facts)) {
    r.facts = r.facts.map((f) =>
      f && typeof f === 'object' && 'imageUrl' in (f as Record<string, unknown>)
        ? { ...(f as Record<string, unknown>), imageUrl: res((f as Record<string, unknown>).imageUrl) }
        : f,
    );
  }
  return r;
}

/** R2 object keys for a learning path — currently just its cover image, when
 *  that's a key (not an external URL). The keys E-09 uploads for a path. */
export function collectPathImageKeys(path: { coverImageUrl?: string | null }): string[] {
  const cover = path.coverImageUrl;
  return typeof cover === 'string' && cover.length > 0 && !isExternalUrl(cover) ? [cover] : [];
}

/** Resolve a learning path's key-based `coverImageUrl` to a full URL against
 *  `base` (R2_PUBLIC_URL) — same key model as countries, so the CDN domain
 *  lives in one place. No-op for external URLs and an absent/empty base. */
export function resolvePathImageUrls(row: unknown, base: string): unknown {
  if (!row || typeof row !== 'object') return row;
  const r = { ...(row as Record<string, unknown>) };
  if (typeof r.coverImageUrl === 'string') r.coverImageUrl = resolveImageUrl(r.coverImageUrl, base);
  return r;
}
