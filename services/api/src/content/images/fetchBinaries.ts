// E-02b — download real image BINARIES for already-authored R2 keys into the
// staging dir, so `content:images` can upload them. This is the gap left by
// `content:fetch` (which only builds YAML skeletons + suggests image URLs).
//
// Two sources, by key kind:
//   - landmark-* / fact-*  → Wikimedia Commons (real, named places; captures
//     license + author for attribution). No API key.
//   - hero / gallery / path cover → Unsplash (visual quality; reuses the
//     existing UNSPLASH_ACCESS_KEY + parser; pings download_location per terms).
//   - map  → intentionally NOT fetched: locator maps aren't reliably
//     photo-searchable and the `.png` key would get wrong content. Reported so
//     the author handles maps deliberately.
//
// All effects (search, download, fs) are injected so the flow is unit-testable
// without network. The CLI (`images-fetch.cli.ts`) wires the real effects.

import type { CountryContent } from '@wandolo/shared';
import { mapUnsplashResults } from '../fetch/sources.js';
import { isExternalUrl } from './refs.js';

export type ImageSource = 'wikimedia' | 'unsplash';

/** One image to fetch: the R2 key (also the staging-relative path), the search
 *  query, and which source to search. */
export interface FetchEntry {
  key: string;
  query: string;
  source: ImageSource;
  /** Broader query tried when the primary returns nothing (Unsplash only) — e.g.
   *  a gallery's sentence-caption matches no stock photo, so fall back to the
   *  country name, which always has results. */
  fallbackQuery?: string;
}

/** A resolved candidate image from a source, with attribution. */
export interface ImageHit {
  /** Direct URL to download the bytes from. */
  url: string;
  /** Human page for the image (for review + attribution). */
  sourceUrl: string;
  author: string;
  license: string;
  /** Unsplash-only: must be pinged when the photo is used (API terms). */
  downloadLocation?: string;
}

/** A persisted attribution record (written to `_images/_credits.json`). `source`
 *  also allows `'direct'` for an image grabbed from a bare URL (no auto-credit). */
export interface Credit {
  key: string;
  source: ImageSource | 'direct';
  query: string;
  sourceUrl: string;
  author: string;
  license: string;
}

export type CreditsFile = Record<string, Credit>;

export type EntryStatus =
  | 'fetched' // downloaded + written
  | 'skipped' // already staged (resumable)
  | 'no-result' // source returned nothing for the query
  | 'no-key' // Unsplash needed but UNSPLASH_ACCESS_KEY unset
  | 'empty'; // source returned an empty body

export interface EntryResult {
  key: string;
  source: ImageSource;
  status: EntryStatus;
  credit?: Credit;
}

// ── Planning (pure) ──────────────────────────────────────────────────────────

/** What a country needs fetched. Skips external values (e.g. flag) and the
 *  static map. Gallery uses the authored caption as the query (it describes the
 *  exact photo wanted); landmarks/facts use their name/title for an exact match. */
export function planCountryImages(country: CountryContent): FetchEntry[] {
  const entries: FetchEntry[] = [];
  // queryFn receives the guard-confirmed key so it can derive a query from the
  // slug without a non-null assertion.
  const add = (
    key: string | null | undefined,
    queryFn: (k: string) => string,
    source: ImageSource,
    fallbackFn?: (k: string) => string,
  ): void => {
    if (typeof key === 'string' && key.length > 0 && !isExternalUrl(key)) {
      entries.push({
        key,
        query: queryFn(key),
        source,
        ...(fallbackFn ? { fallbackQuery: fallbackFn(key) } : {}),
      });
    }
  };

  add(country.heroImageUrl, () => `${country.name} landscape`, 'unsplash', () => country.name);
  for (const g of country.gallery) {
    // Use the caption's first content words (distinct per slot, matchable),
    // NOT the whole sentence (no match) or the country name (every slot would
    // get the same #1 photo → duplicates). Fall back to a 2-word form.
    const caption = g.caption?.trim() ?? '';
    const primary = (caption && captionKeywords(caption, 3)) || `${country.name} scenery`;
    const fallback = (caption && captionKeywords(caption, 2)) || country.name;
    add(g.url, () => primary, 'unsplash', () => fallback);
  }
  for (const l of country.culture.landmarks) {
    add(l.imageUrl, () => `${l.name}, ${country.name}`, 'wikimedia');
  }
  for (const f of country.facts) {
    // The fact title is editorial ("Mountains, not just heat") — a poor search
    // term. The key slug (`fact-chappal-waddi`) names the real subject, which
    // matches Commons far better.
    add(f.imageUrl, (k) => `${subjectFromKey(k)}, ${country.name}`, 'wikimedia');
  }
  // mapImageUrl intentionally omitted — see file header.
  return entries;
}

/** Human subject from an authored image key, e.g.
 *  `countries/ng/fact-benin-bronzes.jpg` → `benin bronzes`. */
function subjectFromKey(key: string): string {
  const base = key.split('/').pop() ?? key;
  const stem = base.replace(/\.[^.]+$/, '');
  return stem.replace(/^(fact|landmark|hero|gallery)-/, '').replace(/-/g, ' ').trim();
}

const CAPTION_STOPWORDS = new Set([
  'the', 'a', 'an', 'of', 'at', 'in', 'on', 'with', 'and', 'or', 'to', 'into',
  'across', 'over', 'under', 'above', 'below', 'for', 'from', 'by', 'its', 'their',
]);

/** Trim a descriptive sentence caption to its first `take` content words (drop
 *  punctuation, articles + stopwords). Far better as a stock-photo query than the
 *  whole sentence (which matches nothing), and DISTINCT per caption so two
 *  gallery slots don't both collapse to the same fallback image. */
export function captionKeywords(caption: string, take: number): string {
  return caption
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 0 && !CAPTION_STOPWORDS.has(w.toLowerCase()))
    .slice(0, take)
    .join(' ');
}

/** A learning path's cover (Unsplash). */
export function planPathImages(path: {
  coverImageUrl?: string | null;
  title?: string;
}): FetchEntry[] {
  const key = path.coverImageUrl;
  if (typeof key !== 'string' || key.length === 0 || isExternalUrl(key)) return [];
  return [{ key, query: 'world travel map collage', source: 'unsplash', fallbackQuery: 'travel' }];
}

// ── Source URLs + parsers (pure) ─────────────────────────────────────────────

/** Wikimedia Commons file-search (namespace 6), one hit, scaled to ~1600px with
 *  license/author/mediatype metadata. `filetype:bitmap` keeps the result to real
 *  photos — without it Commons search can return PDFs/DjVu scans (e.g. a book
 *  cover) whose `.pdf.jpg` thumbnail is a useless, wrong "photo". */
export function wikimediaSearchUrl(query: string): string {
  const q = encodeURIComponent(`${query} filetype:bitmap`);
  return (
    'https://commons.wikimedia.org/w/api.php?action=query&format=json' +
    `&generator=search&gsrsearch=${q}&gsrnamespace=6&gsrlimit=1` +
    '&prop=imageinfo&iiprop=url%7Cextmetadata%7Cmediatype&iiurlwidth=1600'
  );
}

/** Strip HTML tags/entities from Commons' `extmetadata` (Artist is HTML).
 *  Tags become spaces so adjacent elements don't fuse ("AuthorAuthor"). */
function stripHtml(value: string): string {
  return value
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

interface WikimediaImageInfo {
  url?: string;
  thumburl?: string;
  descriptionurl?: string;
  /** 'BITMAP' for photos; 'OFFICE'/'DRAWING'/etc. for PDFs/SVGs we must reject. */
  mediatype?: string;
  extmetadata?: {
    LicenseShortName?: { value?: string };
    Artist?: { value?: string };
  };
}

/** First Commons file result → an `ImageHit`, or null when nothing usable.
 *  Non-bitmap results (PDF/DjVu/SVG scans that slipped past the query filter)
 *  are rejected so a wrong "photo" never gets staged. */
export function parseWikimediaImage(json: unknown): ImageHit | null {
  if (!json || typeof json !== 'object') return null;
  const pages = (json as { query?: { pages?: Record<string, unknown> } }).query?.pages;
  if (!pages || typeof pages !== 'object') return null;
  for (const page of Object.values(pages)) {
    const info = (page as { imageinfo?: WikimediaImageInfo[] }).imageinfo?.[0];
    if (info?.mediatype && info.mediatype !== 'BITMAP') continue;
    const url = info?.thumburl ?? info?.url;
    if (!url) continue;
    const meta = info?.extmetadata;
    return {
      url,
      sourceUrl: info?.descriptionurl ?? '',
      author: meta?.Artist?.value ? stripHtml(meta.Artist.value) : 'Wikimedia Commons',
      license: meta?.LicenseShortName?.value ?? 'See source',
    };
  }
  return null;
}

/** Unsplash photo search (one landscape hit). */
export function unsplashImageSearchUrl(query: string): string {
  const q = encodeURIComponent(query);
  return `https://api.unsplash.com/search/photos?query=${q}&orientation=landscape&per_page=1&content_filter=high`;
}

/** First Unsplash result → an `ImageHit`, or null when nothing matched. */
export function parseUnsplashImage(json: unknown): ImageHit | null {
  const first = mapUnsplashResults(json)[0];
  if (!first) return null;
  return {
    url: first.url,
    sourceUrl: first.pageUrl,
    author: first.author || 'Unsplash',
    license: 'Unsplash License',
    downloadLocation: first.downloadLocation || undefined,
  };
}

// ── Credits (pure) ───────────────────────────────────────────────────────────

/** Merge new credits over an existing map, keyed by image key (last wins). */
export function mergeCredits(existing: CreditsFile, additions: readonly Credit[]): CreditsFile {
  const out: CreditsFile = { ...existing };
  for (const c of additions) out[c.key] = c;
  return out;
}

// ── Orchestration (injected effects) ─────────────────────────────────────────

export interface BinaryFetchDeps {
  /** Cached JSON search (wraps `cachedFetchJson`). */
  searchJson(url: string, headers?: Record<string, string>): Promise<unknown>;
  /** Download raw image bytes. Throws on a non-2xx response. */
  download(url: string): Promise<Uint8Array>;
  /** Is this key already staged? (resumability) */
  exists(key: string): Promise<boolean>;
  /** Write staged bytes for a key. */
  write(key: string, bytes: Uint8Array): Promise<void>;
  /** Unsplash access key, when configured. */
  unsplashKey?: string;
  /** Best-effort ping of Unsplash's `download_location` (API terms). */
  triggerDownload?(url: string, headers: Record<string, string>): Promise<void>;
}

const UNSPLASH_AUTH = (key: string): Record<string, string> => ({ Authorization: `Client-ID ${key}` });

/** Fetch one entry: skip if staged, search the right source, download + write,
 *  return a result (with a `credit` when fetched). Never throws on a missing
 *  match — only a hard I/O fault (e.g. download throwing) propagates. */
export async function fetchEntry(entry: FetchEntry, deps: BinaryFetchDeps): Promise<EntryResult> {
  const base = { key: entry.key, source: entry.source };
  if (await deps.exists(entry.key)) return { ...base, status: 'skipped' };

  let hit: ImageHit | null;
  if (entry.source === 'wikimedia') {
    hit = parseWikimediaImage(await deps.searchJson(wikimediaSearchUrl(entry.query)));
  } else {
    if (!deps.unsplashKey) return { ...base, status: 'no-key' };
    const auth = UNSPLASH_AUTH(deps.unsplashKey);
    hit = parseUnsplashImage(await deps.searchJson(unsplashImageSearchUrl(entry.query), auth));
    // The specific query (e.g. a sentence caption) found nothing — retry the
    // broader fallback so the slot still gets a usable image.
    if (!hit && entry.fallbackQuery) {
      hit = parseUnsplashImage(
        await deps.searchJson(unsplashImageSearchUrl(entry.fallbackQuery), auth),
      );
    }
  }
  if (!hit) return { ...base, status: 'no-result' };

  const bytes = await deps.download(hit.url);
  if (bytes.length === 0) return { ...base, status: 'empty' };
  await deps.write(entry.key, bytes);

  if (hit.downloadLocation && deps.unsplashKey && deps.triggerDownload) {
    await deps.triggerDownload(hit.downloadLocation, UNSPLASH_AUTH(deps.unsplashKey));
  }

  const credit: Credit = {
    key: entry.key,
    source: entry.source,
    query: entry.query,
    sourceUrl: hit.sourceUrl,
    author: hit.author,
    license: hit.license,
  };
  return { ...base, status: 'fetched', credit };
}

// ── Grab one image by URL (manual curation, auto-credit) ─────────────────────

export type GrabSource =
  | { kind: 'unsplash'; id: string }
  | { kind: 'wikimedia'; title: string }
  | { kind: 'direct'; url: string };

/** Recognise a pasted image URL. Unsplash photo pages + Wikimedia Commons file
 *  pages carry attribution we can auto-extract; a bare image URL can be grabbed
 *  but has no derivable credit. Returns null for anything unrecognised. */
export function classifyGrabUrl(raw: string): GrabSource | null {
  const url = raw.trim();
  if (/unsplash\.com\/photos\//i.test(url)) {
    // …/photos/<id> or …/photos/<slug>-<id>; the id is the trailing 11 chars.
    const last = (url.split(/[?#]/)[0] ?? '').replace(/\/+$/, '').split('/').pop() ?? '';
    const id = last.slice(-11);
    return /^[A-Za-z0-9_-]{11}$/.test(id) ? { kind: 'unsplash', id } : null;
  }
  const wiki = url.match(/\/wiki\/((?:File|Image):[^?#]+)/i);
  if (wiki) return { kind: 'wikimedia', title: decodeURIComponent(wiki[1]!) };
  if (/^https?:\/\/[^?#]+\.(jpe?g|png|webp|gif|avif)([?#]|$)/i.test(url)) {
    return { kind: 'direct', url };
  }
  return null;
}

/** Unsplash single-photo endpoint (vs. search). */
export function unsplashPhotoApiUrl(id: string): string {
  return `https://api.unsplash.com/photos/${encodeURIComponent(id)}`;
}

/** Commons imageinfo for a specific `File:…` title (vs. search). */
export function wikimediaFileInfoUrl(title: string): string {
  return (
    'https://commons.wikimedia.org/w/api.php?action=query&format=json' +
    `&titles=${encodeURIComponent(title)}` +
    '&prop=imageinfo&iiprop=url%7Cextmetadata%7Cmediatype&iiurlwidth=1600'
  );
}

export type GrabStatus = 'fetched' | 'no-key' | 'unsupported' | 'no-result' | 'empty';

export interface GrabResult {
  status: GrabStatus;
  credit?: Credit;
}

/** Download a SPECIFIC image (chosen by the author) into `key`, auto-extracting
 *  the credit from its Unsplash/Wikimedia source. A bare image URL is grabbed
 *  with an empty credit. Reuses the same injected effects as `fetchEntry`. */
export async function grabImage(
  key: string,
  url: string,
  deps: BinaryFetchDeps,
): Promise<GrabResult> {
  const grab = classifyGrabUrl(url);
  if (!grab) return { status: 'unsupported' };

  let hit: ImageHit | null;
  if (grab.kind === 'unsplash') {
    if (!deps.unsplashKey) return { status: 'no-key' };
    const auth = UNSPLASH_AUTH(deps.unsplashKey);
    const photo = await deps.searchJson(unsplashPhotoApiUrl(grab.id), auth);
    // Reuse the search parser by wrapping the single photo as a 1-item result.
    hit = parseUnsplashImage({ results: [photo] });
  } else if (grab.kind === 'wikimedia') {
    hit = parseWikimediaImage(await deps.searchJson(wikimediaFileInfoUrl(grab.title)));
  } else {
    hit = { url: grab.url, sourceUrl: grab.url, author: '', license: '' };
  }
  if (!hit) return { status: 'no-result' };

  const bytes = await deps.download(hit.url);
  if (bytes.length === 0) return { status: 'empty' };
  await deps.write(key, bytes);

  if (hit.downloadLocation && deps.unsplashKey && deps.triggerDownload) {
    await deps.triggerDownload(hit.downloadLocation, UNSPLASH_AUTH(deps.unsplashKey));
  }

  const credit: Credit = {
    key,
    source: grab.kind,
    query: url,
    sourceUrl: hit.sourceUrl,
    author: hit.author,
    license: hit.license,
  };
  return { status: 'fetched', credit };
}
