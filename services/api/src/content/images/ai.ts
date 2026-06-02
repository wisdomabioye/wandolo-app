// AI-assisted image curation via OpenRouter (an OpenAI-compatible gateway to
// many models — provider-agnostic, like our DATABASE_URL stance). TWO jobs:
//
//   1. understandCaption — turn an authored caption ("African penguins gathered
//      on the sand at Boulders Beach") into the best image-search query
//      ("African penguin Boulders Beach"), robustly, without the regex
//      edge-cases the heuristic hits.
//   2. rankByVision — given the caption + N candidate thumbnails, actually LOOK
//      and pick the one that depicts it (rejecting wrong subjects), with a
//      confidence so low-confidence slots can be flagged for human review.
//
// This module is PURE (prompt builders + response parsers) plus thin
// orchestration over an injected `AiClient`. The real network client lives in
// fetchDeps.ts (coverage-excluded glue); tests pass a stub. Everything is
// OPTIONAL — without an OpenRouter key the fetcher's heuristic path is unchanged.

/** Default models — overridable via OPENROUTER_MODEL / OPENROUTER_VISION_MODEL.
 *  Latest Claude per project guidance; cheap enough for a one-off content build. */
export const DEFAULT_TEXT_MODEL = 'anthropic/claude-haiku-4.5';
export const DEFAULT_VISION_MODEL = 'anthropic/claude-haiku-4.5';

export type ChatContentPart =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string } };

export interface ChatMessage {
  role: 'system' | 'user';
  content: string | ChatContentPart[];
}

/** Injected OpenRouter client — returns the assistant's text for one chat
 *  completion against `model`. Real impl in fetchDeps.ts; stubbed in tests. */
export interface AiClient {
  textModel: string;
  visionModel: string;
  chat(messages: ChatMessage[], model: string): Promise<string>;
}

/** Best-effort extraction of the first JSON object from a model reply (which may
 *  wrap it in prose or a ```json fence). */
function extractJson(text: string): Record<string, unknown> | null {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    const parsed: unknown = JSON.parse(text.slice(start, end + 1));
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

// ── 1. Caption → search query ────────────────────────────────────────────────

export interface CaptionQuery {
  /** The best image-search query (depicted subject + named place). */
  query: string;
  /** Broader fallbacks, tried if the primary finds nothing. */
  altQueries: string[];
}

const CAPTION_SYSTEM =
  'You turn a photo caption into a concise image-search query for Wikimedia ' +
  'Commons and stock photo sites. Output the DEPICTED SUBJECT plus the NAMED ' +
  'PLACE — drop verbs, articles, and mood words. Keep proper names intact ' +
  '(e.g. "Cape of Good Hope", "Maasai Mara"). Include the country only when it ' +
  'disambiguates. Reply ONLY with JSON: ' +
  '{"query": "<best query>", "altQueries": ["<broader>", "<broadest>"]}.';

export function buildCaptionMessages(caption: string, country: string): ChatMessage[] {
  return [
    { role: 'system', content: CAPTION_SYSTEM },
    { role: 'user', content: `Country: ${country}\nCaption: ${caption}` },
  ];
}

export function parseCaptionResponse(text: string): CaptionQuery | null {
  const obj = extractJson(text);
  const query = typeof obj?.query === 'string' ? obj.query.trim() : '';
  if (!query) return null;
  const altQueries = Array.isArray(obj?.altQueries)
    ? obj.altQueries.filter((q): q is string => typeof q === 'string' && q.trim().length > 0).map((q) => q.trim())
    : [];
  return { query, altQueries };
}

/** Ask the model for the best search query for a caption. Null on any failure
 *  (the caller falls back to the heuristic query). */
export async function understandCaption(
  client: AiClient,
  caption: string,
  country: string,
): Promise<CaptionQuery | null> {
  const text = await client.chat(buildCaptionMessages(caption, country), client.textModel);
  return parseCaptionResponse(text);
}

// ── 2. Vision pick ───────────────────────────────────────────────────────────

export interface VisionVerdict {
  /** Index of the best candidate, or -1 when NONE acceptably depicts the caption. */
  bestIndex: number;
  /** 0..1 — low values flag the slot for human review. */
  confidence: number;
  reason?: string;
}

const VISION_SYSTEM =
  'You are a strict photo editor choosing the single image that best depicts a ' +
  'caption. Reject images showing the WRONG subject even if related (an ' +
  'elephant is not a lion; a beach is not penguins). If none clearly depicts ' +
  'the caption, choose -1. Reply ONLY with JSON: ' +
  '{"bestIndex": <int or -1>, "confidence": <0..1>, "reason": "<short>"}.';

export function buildVisionMessages(caption: string, imageUrls: string[]): ChatMessage[] {
  const parts: ChatContentPart[] = [
    {
      type: 'text',
      text:
        `Caption: "${caption}"\n` +
        `Below are ${imageUrls.length} candidate images, numbered from 0. Pick the ONE ` +
        `that best depicts the caption, or -1 if none clearly does.`,
    },
  ];
  imageUrls.forEach((url, i) => {
    parts.push({ type: 'text', text: `Image ${i}:` });
    parts.push({ type: 'image_url', image_url: { url } });
  });
  return [
    { role: 'system', content: VISION_SYSTEM },
    { role: 'user', content: parts },
  ];
}

export function parseVisionResponse(text: string, count: number): VisionVerdict | null {
  const obj = extractJson(text);
  if (typeof obj?.bestIndex !== 'number') return null;
  const idx = Number.isInteger(obj.bestIndex) ? obj.bestIndex : -1;
  const bestIndex = idx >= 0 && idx < count ? idx : -1;
  const confidence =
    typeof obj.confidence === 'number' ? Math.max(0, Math.min(1, obj.confidence)) : 0;
  return { bestIndex, confidence, reason: typeof obj.reason === 'string' ? obj.reason : undefined };
}

/** Show the model the caption + candidate thumbnails and let it pick. Null on
 *  any failure (the caller falls back to title-score ranking). */
export async function rankByVision(
  client: AiClient,
  caption: string,
  imageUrls: string[],
): Promise<VisionVerdict | null> {
  if (imageUrls.length === 0) return null;
  const text = await client.chat(buildVisionMessages(caption, imageUrls), client.visionModel);
  return parseVisionResponse(text, imageUrls.length);
}
