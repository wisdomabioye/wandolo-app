// Profanity check for user-supplied public strings (display names today;
// future: usernames, journal notes if surfaced socially).
//
// A focused, dependency-free filter — not a perfect one (profanity filtering is
// an unsolvable arms race). Two tiers keep false positives low:
//   1. STRONG terms (the most egregious slurs) are matched as a SUBSTRING of the
//      letters-only form, so evasions like `f.u.c.k` / `f u c k` / `n1gger` are
//      caught. These never legitimately appear inside real names.
//   2. Collision-prone words ("ass", "dick", "fag" …) are matched only as a
//      WHOLE TOKEN, so legit names ("Dickson", "Assange", "Glass", "Fagan")
//      pass. Separated short words (a-s-s) intentionally slip through — blocking
//      them would flag far more legitimate names than it's worth.
// Known limitation: the Scunthorpe problem (a legit word containing a slur)
// blocks a few real place/surname strings — acceptable for a chosen display name.

const LEET: Record<string, string> = {
  '0': 'o',
  '1': 'i',
  '3': 'e',
  '4': 'a',
  '5': 's',
  '7': 't',
  '8': 'b',
  '@': 'a',
  $: 's',
};

/** lowercase + strip diacritics + de-leet, so evasions normalize to plain text. */
function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // strip combining diacritical marks
    .replace(/[01345789@$]/g, (c) => LEET[c] ?? c);
}

// Substring-matched against the letters-only form (no legit-name collisions).
const STRONG_TERMS = ['fuck', 'motherfucker', 'nigger', 'nigga', 'faggot', 'cunt'] as const;

// Whole-token-matched (collision-prone or milder — exact match avoids flagging
// "Dickson", "Glass", "Assange", etc.).
const TOKEN_TERMS = new Set([
  'shit',
  'ass',
  'asshole',
  'dick',
  'dickhead',
  'bitch',
  'bastard',
  'piss',
  'pussy',
  'slut',
  'whore',
  'prick',
  'cock',
  'twat',
  'wank',
  'wanker',
  'fag',
  'spic',
  'chink',
  'kike',
  'retard',
]);

const REASON = 'Display name contains inappropriate language.';

export interface ProfanityResult {
  clean: boolean;
  /** Populated when `clean=false` for the caller to surface in the error. */
  reason?: string;
}

export function checkProfanity(value: string): ProfanityResult {
  const normalized = normalize(value);

  const lettersOnly = normalized.replace(/[^a-z]/g, '');
  for (const term of STRONG_TERMS) {
    if (lettersOnly.includes(term)) return { clean: false, reason: REASON };
  }

  for (const token of normalized.split(/[^a-z]+/)) {
    if (token && TOKEN_TERMS.has(token)) return { clean: false, reason: REASON };
  }

  return { clean: true };
}
