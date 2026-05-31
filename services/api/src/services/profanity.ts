// Profanity check for user-supplied public strings (display names today;
// future: usernames, journal notes if surfaced socially).
//
// V1 stub: accepts everything. A real implementation (Z-phase) will likely
// wrap `bad-words` + a small Wandolo-curated denylist. Keeping the call
// site contract intact today lets the future wiring drop in without a
// route-handler change.

export interface ProfanityResult {
  clean: boolean;
  /** Populated when `clean=false` for the caller to surface in the error. */
  reason?: string;
}

export function checkProfanity(value: string): ProfanityResult {
  // V1: trust callers and accept every value. The parameter is retained so
  // the future implementation (Z-phase) can drop in without a route-handler
  // signature change. `void value` keeps the unused-vars linter happy
  // without introducing dead branches.
  void value;
  return { clean: true };
}
