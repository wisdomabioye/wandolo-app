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
import { rankByVision, understandCaption, type AiClient, type CaptionQuery } from './ai.js';

export type ImageSource = 'wikimedia' | 'unsplash';

/** One search attempt — a source paired with the query to run against it.
 *  Different sources want different queries (Commons wants the named subject;
 *  Unsplash wants keyword vibes), so the query travels WITH the source. */
export interface FetchAttempt {
  source: ImageSource;
  query: string;
}

/** One image to fetch: the R2 key (also the staging-relative path) and an
 *  ordered list of attempts. `fetchEntry` runs them in order and the FIRST to
 *  return a usable hit wins — so the ordering encodes the source PREFERENCE.
 *  A gallery slot leads with Wikimedia (the real, named subject its caption
 *  describes — what Commons documents and stock sites lack) and falls back to
 *  Unsplash; a hero leads with Unsplash (a curated landscape) since Commons for
 *  a bare country name tends to surface flags/maps. */
export interface FetchEntry {
  key: string;
  attempts: FetchAttempt[];
  /** What the image should depict — the authored caption / subject. Used by the
   *  AI path (query understanding + vision matching). Absent → AI skips it. */
  caption?: string;
  /** Country name, for the AI query-understanding prompt context. */
  country?: string;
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
  /** Vision pick confidence (0..1), when the AI path chose this image. */
  confidence?: number;
  /** True when the vision pick was below the review threshold — verify by hand. */
  review?: boolean;
}

// ── Planning (pure) ──────────────────────────────────────────────────────────

/** What a country needs fetched, as an ordered list of (source, query) attempts
 *  per image. Skips external values (e.g. flag) and the static map. The ordering
 *  is the source preference (see `FetchEntry`); Commons gets the named subject,
 *  Unsplash gets the keyword form. */
export function planCountryImages(country: CountryContent): FetchEntry[] {
  const entries: FetchEntry[] = [];
  // `build` receives the guard-confirmed key so a query can derive from the slug
  // without a non-null assertion. Attempts with an empty query are dropped, so a
  // missing subject simply removes that source rather than searching "".
  const add = (
    key: string | null | undefined,
    build: (k: string) => FetchAttempt[],
    caption: (k: string) => string,
  ): void => {
    if (typeof key === 'string' && key.length > 0 && !isExternalUrl(key)) {
      const attempts = build(key).filter((a) => a.query.trim().length > 0);
      if (attempts.length > 0) {
        const cap = caption(key).trim();
        // `country` + `caption` feed the optional AI path (query understanding +
        // vision matching); the heuristic attempts run identically without them.
        entries.push({ key, attempts, country: country.name, ...(cap ? { caption: cap } : {}) });
      }
    }
  };

  // Hero: a scenic banner — Unsplash's curated landscape is the right look.
  // Commons for a bare country name skews to flags/maps, so it's a last resort.
  add(
    country.heroImageUrl,
    () => [
      { source: 'unsplash', query: `${country.name} landscape` },
      { source: 'unsplash', query: country.name },
      { source: 'wikimedia', query: `${country.name} landscape` },
    ],
    () => `Scenic landscape of ${country.name}`,
  );

  // Gallery: the caption names a specific subject (a festival, a craft, a
  // place) — exactly what Commons documents and stock sites lack. Lead with
  // Wikimedia on the SUBJECT, fall back to Unsplash on the keyword form (then a
  // broader 2-word form). Distinct per slot so two slots don't collapse to the
  // same #1 photo.
  for (const g of country.gallery) {
    const caption = g.caption?.trim() ?? '';
    const subject = caption ? captionGalleryQuery(caption) : '';
    const kw3 = caption ? captionKeywords(caption, 3) : '';
    const kw2 = caption ? captionKeywords(caption, 2) : '';
    add(
      g.url,
      () => [
        { source: 'wikimedia', query: subject ? `${subject} ${country.name}` : '' },
        { source: 'unsplash', query: kw3 || `${country.name} scenery` },
        { source: 'unsplash', query: kw2 || country.name },
      ],
      () => caption,
    );
  }

  // Landmarks: named places — Commons first (precise), Unsplash as a backup for
  // anything Commons doesn't have.
  for (const l of country.culture.landmarks) {
    add(
      l.imageUrl,
      () => [
        { source: 'wikimedia', query: `${l.name}, ${country.name}` },
        { source: 'unsplash', query: `${l.name} ${country.name}` },
      ],
      () => l.name,
    );
  }

  // Facts: the key slug (`fact-benin-bronzes`) names the real subject far better
  // than the editorial title; Commons documents these, Unsplash is the backup.
  for (const f of country.facts) {
    add(
      f.imageUrl,
      (k) => [
        { source: 'wikimedia', query: `${subjectFromKey(k)}, ${country.name}` },
        { source: 'unsplash', query: `${subjectFromKey(k)} ${country.name}` },
      ],
      (k) => subjectFromKey(k),
    );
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

const CAPITALISED = /^\p{Lu}/u;

/** The named SUBJECT of a caption — the first run of proper-noun (capitalised)
 *  words, which Commons indexes precisely. The opening word is always
 *  capitalised (sentence start) so it only joins the run when the NEXT word is
 *  also a proper noun (a multi-word name like "Zuma Rock", "Niger Delta") AND it
 *  isn't a hyphenated compound adjective ("Hand-woven"). Falls back to the
 *  keyword form when the caption names nothing (e.g. "A plate of jollof rice").
 *
 *  Examples: "Hand-woven Aso Oke cloth…" → "Aso Oke"; "Zuma Rock looming over…"
 *  → "Zuma Rock"; "…in Yankari National Park." → "Yankari National Park";
 *  "Horsemen … at a northern Durbar festival." → "Durbar". */
export function captionSubject(caption: string): string {
  const words = caption
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 0);

  const isProper = (w: string | undefined): boolean =>
    !!w && CAPITALISED.test(w) && !CAPTION_STOPWORDS.has(w.toLowerCase());

  const runs: string[][] = [];
  let cur: string[] = [];
  for (let i = 0; i < words.length; i += 1) {
    // The sentence-initial word counts only as the head of a multi-word name —
    // i.e. the following word is also a proper noun — and never when it's a
    // hyphenated compound adjective ("Hand-woven", "Deep-orange").
    const proper =
      i === 0 ? isProper(words[0]) && !words[0]!.includes('-') && isProper(words[1]) : isProper(words[i]);
    if (proper) {
      cur.push(words[i]!);
    } else if (cur.length > 0) {
      runs.push(cur);
      cur = [];
    }
  }
  if (cur.length > 0) runs.push(cur);

  return runs[0]?.join(' ') || captionKeywords(caption, 3);
}

const VERB_FORM = /(?:ing|ed)$/i;

/** The DEPICTED subject of a caption: its first one or two leading content
 *  nouns. The second word joins only when it is NOT a verb form — so "African
 *  penguins" keeps both, but "lion surveying"/"Elephants gathering" keep only
 *  the noun. This matters: a stray verb wrecks the Commons search ("lion
 *  surveying Kruger" returns a carpenter bee; "lion Kruger" returns lions).
 *  Hyphenated compound adjectives ("Hand-woven") are skipped as lead words. */
function leadSubject(caption: string): string {
  const words = caption
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !CAPTION_STOPWORDS.has(w.toLowerCase()) && !w.includes('-'));
  const [first, second] = words;
  if (!first) return '';
  return second && !VERB_FORM.test(second) ? `${first} ${second}` : first;
}

/** The gallery Wikimedia query: the depicted subject + the named place — e.g.
 *  "African penguins gathered … at Boulders Beach" → "African penguins Boulders
 *  Beach"; "lion surveying … Kruger National Park" → "lion Kruger National
 *  Park". The place alone returns any of its photos (an elephant for a lion
 *  caption), so the subject is essential. Subject + place words are merged and
 *  de-duplicated in order, so a shared word ("Zuma Rock") isn't repeated. */
export function captionGalleryQuery(caption: string): string {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const w of `${leadSubject(caption)} ${captionSubject(caption)}`.split(/\s+/)) {
    const k = w.toLowerCase();
    if (!w || seen.has(k)) continue;
    seen.add(k);
    out.push(w);
  }
  return out.join(' ');
}

/** A learning path's cover — a generic travel collage, where Unsplash's curated
 *  stock is the right fit (no specific subject to find on Commons). */
export function planPathImages(path: {
  coverImageUrl?: string | null;
  title?: string;
}): FetchEntry[] {
  const key = path.coverImageUrl;
  if (typeof key !== 'string' || key.length === 0 || isExternalUrl(key)) return [];
  return [
    {
      key,
      attempts: [
        { source: 'unsplash', query: 'world travel map collage' },
        { source: 'unsplash', query: 'travel' },
      ],
    },
  ];
}

// ── Source URLs + parsers (pure) ─────────────────────────────────────────────

/** How many Commons hits to fetch per search. We take several (not one) so the
 *  best can be chosen by title relevance — Commons' own #1 for a place query is
 *  arbitrary among the place's photos (an elephant for "Kruger National Park"). */
const WIKIMEDIA_SEARCH_LIMIT = 8;

/** Wikimedia Commons file-search (namespace 6), top `WIKIMEDIA_SEARCH_LIMIT`
 *  hits, scaled to ~1600px with license/author/mediatype metadata.
 *  `filetype:bitmap` keeps results to real photos — without it Commons search
 *  can return PDFs/DjVu scans (e.g. a book cover) whose `.pdf.jpg` thumbnail is
 *  a useless, wrong "photo". */
export function wikimediaSearchUrl(query: string): string {
  const q = encodeURIComponent(`${query} filetype:bitmap`);
  return (
    'https://commons.wikimedia.org/w/api.php?action=query&format=json' +
    `&generator=search&gsrsearch=${q}&gsrnamespace=6&gsrlimit=${WIKIMEDIA_SEARCH_LIMIT}` +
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

interface WikimediaPage {
  title?: string;
  /** Commons' own search rank (1 = top); used to break ties in `pickWikimediaImage`. */
  index?: number;
  imageinfo?: WikimediaImageInfo[];
}

/** The `query.pages` of a Commons response, as an array, or null if shapeless. */
function wikimediaPages(json: unknown): WikimediaPage[] | null {
  if (!json || typeof json !== 'object') return null;
  const pages = (json as { query?: { pages?: Record<string, unknown> } }).query?.pages;
  if (!pages || typeof pages !== 'object') return null;
  return Object.values(pages) as WikimediaPage[];
}

/** One Commons `imageinfo` → an `ImageHit`, or null when it's not a usable
 *  bitmap (a PDF/DjVu/SVG scan that slipped past the `filetype:bitmap` filter,
 *  or a result with no URL) so a wrong "photo" never gets staged. */
function hitFromWikimediaInfo(info: WikimediaImageInfo | undefined): ImageHit | null {
  if (!info) return null;
  if (info.mediatype && info.mediatype !== 'BITMAP') return null;
  const url = info.thumburl ?? info.url;
  if (!url) return null;
  const meta = info.extmetadata;
  return {
    url,
    sourceUrl: info.descriptionurl ?? '',
    author: meta?.Artist?.value ? stripHtml(meta.Artist.value) : 'Wikimedia Commons',
    license: meta?.LicenseShortName?.value ?? 'See source',
  };
}

/** First usable Commons result → an `ImageHit`. Used for a single-file lookup
 *  (the grab path), where there's exactly one page and no ranking to do. */
export function parseWikimediaImage(json: unknown): ImageHit | null {
  const pages = wikimediaPages(json);
  if (!pages) return null;
  for (const page of pages) {
    const hit = hitFromWikimediaInfo(page.imageinfo?.[0]);
    if (hit) return hit;
  }
  return null;
}

const QUERY_DROP = new Set([...CAPTION_STOPWORDS, 'filetype', 'bitmap']);

/** A query's distinct content words (lowercased), for title matching. */
function queryTerms(query: string): string[] {
  const seen = new Set<string>();
  for (const w of query.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, ' ').split(/\s+/)) {
    if (w.length > 1 && !QUERY_DROP.has(w)) seen.add(w);
  }
  return [...seen];
}

/** Choose the BEST Commons result for `query`, not just the first: the bitmap
 *  whose file TITLE shares the most content words with the query. Commons' own
 *  #1 for a place query is arbitrary among that place's photos (an elephant for
 *  "lion … Kruger National Park"); scoring titles prefers the file that actually
 *  names the subject ("Lion at Kruger National Park"). Ties — including all-zero
 *  opaque titles like "DSC_1234" — fall back to Commons' search rank. Candidates
 *  in `exclude` (images already claimed by another slot) are skipped, so two
 *  slots searching the same subject get DIFFERENT photos. */
export function pickWikimediaImage(
  json: unknown,
  query: string,
  exclude: ReadonlySet<string> = NO_EXCLUDE,
): ImageHit | null {
  return wikimediaCandidates(json, query, exclude)[0] ?? null;
}

/** All usable Commons bitmaps for `query`, best-first (title-score desc, then
 *  Commons rank), excluding already-claimed images. Backs both the title-only
 *  pick (take `[0]`) and the vision path (show the top few thumbnails). */
export function wikimediaCandidates(
  json: unknown,
  query: string,
  exclude: ReadonlySet<string> = NO_EXCLUDE,
): ImageHit[] {
  const pages = wikimediaPages(json);
  if (!pages) return [];
  const terms = queryTerms(query);
  const scored: { hit: ImageHit; score: number; index: number }[] = [];
  for (const page of pages) {
    const hit = hitFromWikimediaInfo(page.imageinfo?.[0]);
    if (!hit) continue;
    if (hit.sourceUrl && exclude.has(hit.sourceUrl)) continue; // already claimed by another slot
    const title = (page.title ?? '').toLowerCase();
    const score = terms.filter((t) => title.includes(t)).length;
    scored.push({ hit, score, index: page.index ?? Number.MAX_SAFE_INTEGER });
  }
  scored.sort((a, b) => b.score - a.score || a.index - b.index);
  return scored.map((s) => s.hit);
}

/** Unsplash photo search — a few landscape hits (not one) so a result already
 *  claimed by another slot can be skipped for a distinct one. */
export function unsplashImageSearchUrl(query: string): string {
  const q = encodeURIComponent(query);
  return `https://api.unsplash.com/search/photos?query=${q}&orientation=landscape&per_page=5&content_filter=high`;
}

/** Shared empty exclusion set — avoids allocating one per call. */
const NO_EXCLUDE: ReadonlySet<string> = new Set();

/** The first Unsplash result whose photo page isn't already claimed → an
 *  `ImageHit`, so two slots in a run don't land the same photo. */
export function pickUnsplashImage(
  json: unknown,
  exclude: ReadonlySet<string> = NO_EXCLUDE,
): ImageHit | null {
  return unsplashCandidates(json, exclude)[0] ?? null;
}

/** Unsplash results (rank order) not already claimed → `ImageHit`s. Backs both
 *  the first-pick (`[0]`) and the vision path. */
export function unsplashCandidates(
  json: unknown,
  exclude: ReadonlySet<string> = NO_EXCLUDE,
): ImageHit[] {
  const out: ImageHit[] = [];
  for (const r of mapUnsplashResults(json)) {
    if (r.pageUrl && exclude.has(r.pageUrl)) continue;
    out.push({
      url: r.url,
      sourceUrl: r.pageUrl,
      author: r.author || 'Unsplash',
      license: 'Unsplash License',
      downloadLocation: r.downloadLocation || undefined,
    });
  }
  return out;
}

/** First Unsplash result → an `ImageHit` (no de-dup). Used by the grab path,
 *  which wraps a single chosen photo. */
export function parseUnsplashImage(json: unknown): ImageHit | null {
  return pickUnsplashImage(json);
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
  /** AI client, when an OpenRouter key is configured — enables LLM query
   *  understanding + vision-based candidate picking. Absent → heuristic path. */
  ai?: AiClient;
}

/** Cap on candidate thumbnails sent to the vision model per attempt (cost). */
const VISION_MAX_CANDIDATES = 5;
/** Vision confidence below this flags the slot for human review. */
const REVIEW_CONFIDENCE = 0.6;

const UNSPLASH_AUTH = (key: string): Record<string, string> => ({ Authorization: `Client-ID ${key}` });

/** Lead a caption's attempts with the AI-derived query (on both sources), then
 *  the heuristic attempts as fallback (de-duplicated). Pure — the LLM call lives
 *  in `fetchEntry`. */
export function mergeAiAttempts(ai: CaptionQuery, heuristic: FetchAttempt[]): FetchAttempt[] {
  const lead: FetchAttempt[] = [
    { source: 'wikimedia', query: ai.query },
    { source: 'unsplash', query: ai.query },
    ...ai.altQueries.slice(0, 1).map((q) => ({ source: 'wikimedia' as const, query: q })),
  ];
  const seen = new Set(lead.map((a) => `${a.source} ${a.query}`));
  return [...lead, ...heuristic.filter((a) => !seen.has(`${a.source} ${a.query}`))];
}

/** Fetch one entry: skip if staged, then run its attempts IN ORDER until one
 *  yields a usable hit — download + write it and return a `credit`. The credit
 *  + result `source` reflect the attempt that actually hit. Never throws on a
 *  missing match — only a hard I/O fault (e.g. download throwing) propagates.
 *
 *  `used` accumulates the source URLs of images already claimed in this run, so
 *  two slots whose queries resolve to the same subject (a "Kruger" landmark and
 *  a "Kruger" fact) don't both grab the same photo — the second skips it for the
 *  next-best distinct candidate. The chosen image is added to `used` on success.
 *
 *  When `deps.ai` is set AND the entry has a caption: (1) an LLM rewrites the
 *  search query from the caption, and (2) per attempt, a vision model picks the
 *  candidate that best depicts the caption (or rejects all → next attempt),
 *  recording a `confidence` that flags low-confidence picks for review. Without
 *  a client it's the unchanged heuristic + title-rank path. */
export async function fetchEntry(
  entry: FetchEntry,
  deps: BinaryFetchDeps,
  used: Set<string> = new Set(),
): Promise<EntryResult> {
  const nominalSource = entry.attempts[0]?.source ?? 'wikimedia';
  if (await deps.exists(entry.key)) {
    return { key: entry.key, source: nominalSource, status: 'skipped' };
  }

  // (1) AI query understanding — rewrite the queries from the caption.
  let attempts = entry.attempts;
  if (deps.ai && entry.caption && entry.country) {
    let understood: CaptionQuery | null = null;
    try {
      understood = await understandCaption(deps.ai, entry.caption, entry.country);
    } catch {
      understood = null; // network/parse failure → keep heuristic attempts
    }
    if (understood) attempts = mergeAiAttempts(understood, entry.attempts);
  }

  let hit: ImageHit | null = null;
  let hitAttempt: FetchAttempt | null = null;
  let confidence: number | undefined;
  let searchedAny = false; // ran at least one real search
  let skippedUnsplash = false; // an Unsplash attempt we couldn't run (no key)

  for (const attempt of attempts) {
    let candidates: ImageHit[];
    if (attempt.source === 'unsplash') {
      if (!deps.unsplashKey) {
        skippedUnsplash = true;
        continue;
      }
      searchedAny = true;
      candidates = unsplashCandidates(
        await deps.searchJson(unsplashImageSearchUrl(attempt.query), UNSPLASH_AUTH(deps.unsplashKey)),
        used,
      );
    } else {
      searchedAny = true;
      candidates = wikimediaCandidates(
        await deps.searchJson(wikimediaSearchUrl(attempt.query)),
        attempt.query,
        used,
      );
    }
    if (candidates.length === 0) continue;

    if (deps.ai && entry.caption) {
      // (2) Vision pick — show the top few thumbnails, let the model choose.
      const shortlist = candidates.slice(0, VISION_MAX_CANDIDATES);
      let verdict: Awaited<ReturnType<typeof rankByVision>> = null;
      try {
        verdict = await rankByVision(deps.ai, entry.caption, shortlist.map((c) => c.url));
      } catch {
        verdict = null; // vision failure → don't waste the search; use title-best
      }
      if (verdict && verdict.bestIndex >= 0) {
        hit = shortlist[verdict.bestIndex] ?? null;
        confidence = verdict.confidence;
      } else if (verdict === null) {
        hit = candidates[0] ?? null; // couldn't reach the model — fall back to title-best
      }
      // verdict with bestIndex -1 (all rejected) → hit stays null → next attempt
    } else {
      hit = candidates[0] ?? null;
    }
    if (hit) {
      hitAttempt = attempt;
      break;
    }
  }

  if (!hit || !hitAttempt) {
    // Nothing searchable (every attempt was Unsplash with no key) → 'no-key';
    // otherwise we genuinely searched and found nothing acceptable → 'no-result'.
    const status: EntryStatus = !searchedAny && skippedUnsplash ? 'no-key' : 'no-result';
    return { key: entry.key, source: nominalSource, status };
  }

  const source = hitAttempt.source;
  const bytes = await deps.download(hit.url);
  if (bytes.length === 0) return { key: entry.key, source, status: 'empty' };
  await deps.write(entry.key, bytes);
  if (hit.sourceUrl) used.add(hit.sourceUrl); // claim it so later slots don't dup

  if (hit.downloadLocation && deps.unsplashKey && deps.triggerDownload) {
    await deps.triggerDownload(hit.downloadLocation, UNSPLASH_AUTH(deps.unsplashKey));
  }

  const credit: Credit = {
    key: entry.key,
    source,
    query: hitAttempt.query,
    sourceUrl: hit.sourceUrl,
    author: hit.author,
    license: hit.license,
  };
  const review = confidence !== undefined && confidence < REVIEW_CONFIDENCE;
  return { key: entry.key, source, status: 'fetched', credit, confidence, review };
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
