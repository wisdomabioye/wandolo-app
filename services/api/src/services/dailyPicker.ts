// Deterministic daily-discovery selector per `05-FEATURES-V1 §F4`.
//
// Pure logic: caller passes the candidate country pool (already filtered to
// active + not-used-in-last-50-days) and a date string. Same inputs always
// pick the same country across server restarts and pod replicas.

/** mulberry32 — small fast seeded PRNG. */
function mulberry32(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a 32-bit. Stable across runtimes (no Node crypto), good enough as a seed. */
export function hashDateString(dateString: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < dateString.length; i++) {
    h ^= dateString.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * Pick today's discovery from `candidates`.
 *
 * Returns `null` only when the candidate set is empty — caller decides
 * whether that's a 503 (catalog empty) or a fallback (e.g., re-include
 * previously-used countries).
 */
export function pickDailyCountry<T>(dateString: string, candidates: readonly T[]): T | null {
  if (candidates.length === 0) return null;
  const rng = mulberry32(hashDateString(dateString));
  // Single draw — shuffle isn't necessary for "pick one". A draw via the
  // seeded RNG keeps the function trivially auditable.
  const idx = Math.floor(rng() * candidates.length);
  return candidates[idx]!;
}

/** UTC `YYYY-MM-DD` for a given Date — convenience for callers. */
export function utcDateString(d: Date): string {
  return d.toISOString().slice(0, 10);
}
