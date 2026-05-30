// Human-friendly date formatting shared by mobile + (future) web. Pure +
// deterministic (caller can pass `now`) so it's unit-testable without faking
// the clock. Uses local date parts — the displayed "Today / Yesterday" should
// match the viewer's calendar, not UTC.

const MONTH_ABBR = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const;

/** Whole calendar days between two dates, by local midnight (then → now). */
function calendarDaysBetween(then: Date, now: Date): number {
  const a = new Date(then.getFullYear(), then.getMonth(), then.getDate()).getTime();
  const b = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.round((b - a) / 86_400_000);
}

/**
 * Relative day label for recent events, falling back to an absolute "Mon D"
 * (plus year when it differs from `now`) once older than a week.
 *
 * - same day            → "Today"
 * - one day ago         → "Yesterday"
 * - 2..6 days ago       → "N days ago"
 * - otherwise / future  → "May 3" (or "May 3, 2025" across a year boundary)
 *
 * Returns `''` for an unparseable input so callers can render nothing.
 */
export function formatRelativeDay(input: string | Date, now: Date = new Date()): string {
  const then = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(then.getTime())) return '';

  const days = calendarDaysBetween(then, now);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days >= 2 && days <= 6) return `${days} days ago`;

  const monthDay = `${MONTH_ABBR[then.getMonth()]} ${then.getDate()}`;
  return then.getFullYear() === now.getFullYear()
    ? monthDay
    : `${monthDay}, ${then.getFullYear()}`;
}
