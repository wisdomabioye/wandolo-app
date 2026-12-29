// Number formatting helpers shared by mobile + web. Locale-aware where
// possible (Intl is bundled in modern RN engines and the web).
//
// `formatNumber` is used for population, area, XP, and leaderboard counts
// throughout the V1 UI.

/** Locale-aware integer / float with grouping. */
export function formatNumber(value: number, locale?: string): string {
  return new Intl.NumberFormat(locale).format(value);
}

/** Compact form: 1234 → "1.2K", 12_000_000 → "12M". */
export function formatCompactNumber(value: number, locale?: string): string {
  return new Intl.NumberFormat(locale, {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value);
}

/** A count with its noun: "1 country", "3 countries". */
export const countOf = (n: number, one: string, many = `${one}s`): string =>
  `${formatNumber(n)} ${n === 1 ? one : many}`;
