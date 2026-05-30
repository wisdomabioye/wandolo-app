import { describe, expect, it } from 'vitest';
import { formatRelativeDay } from './date';

describe('formatRelativeDay', () => {
  // Fixed reference: Mon 25 May 2026, midday local.
  const now = new Date(2026, 4, 25, 12, 0, 0);

  it('returns "Today" for the same calendar day', () => {
    expect(formatRelativeDay(new Date(2026, 4, 25, 8, 30), now)).toBe('Today');
    expect(formatRelativeDay(new Date(2026, 4, 25, 23, 59), now)).toBe('Today');
  });

  it('returns "Yesterday" for one calendar day prior', () => {
    expect(formatRelativeDay(new Date(2026, 4, 24, 23, 0), now)).toBe('Yesterday');
  });

  it('returns "N days ago" for 2..6 days prior', () => {
    expect(formatRelativeDay(new Date(2026, 4, 22), now)).toBe('3 days ago');
    expect(formatRelativeDay(new Date(2026, 4, 19), now)).toBe('6 days ago');
  });

  it('falls back to "Mon D" at 7+ days within the same year', () => {
    expect(formatRelativeDay(new Date(2026, 4, 18), now)).toBe('May 18');
    expect(formatRelativeDay(new Date(2026, 2, 3), now)).toBe('Mar 3');
  });

  it('includes the year when it differs from now', () => {
    expect(formatRelativeDay(new Date(2025, 4, 3), now)).toBe('May 3, 2025');
  });

  it('handles future dates via the absolute fallback', () => {
    expect(formatRelativeDay(new Date(2026, 4, 26), now)).toBe('May 26');
  });

  it('accepts an ISO string', () => {
    // Build the ISO from a local date so the calendar-day math is unambiguous.
    const iso = new Date(2026, 4, 24, 10, 0).toISOString();
    expect(formatRelativeDay(iso, now)).toBe('Yesterday');
  });

  it('returns empty string for an unparseable input', () => {
    expect(formatRelativeDay('not-a-date', now)).toBe('');
  });
});
