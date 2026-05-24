import { describe, expect, it } from 'vitest';
import { tickStreak } from './streak.js';

const day = (iso: string): Date => new Date(`${iso}T12:00:00Z`);

describe('tickStreak', () => {
  it('starts a streak when there is no previous date', () => {
    const r = tickStreak(null, 0, day('2026-05-23'));
    expect(r).toEqual({
      streakDays: 1,
      ticked: true,
      streakLastDate: day('2026-05-23'),
    });
  });

  it('does not tick on the same calendar day', () => {
    const prev = day('2026-05-23');
    const r = tickStreak(prev, 7, new Date('2026-05-23T20:00:00Z'));
    expect(r.streakDays).toBe(7);
    expect(r.ticked).toBe(false);
    expect(r.streakLastDate).toEqual(prev);
  });

  it('increments by 1 on the next calendar day', () => {
    const r = tickStreak(day('2026-05-23'), 3, day('2026-05-24'));
    expect(r.streakDays).toBe(4);
    expect(r.ticked).toBe(true);
  });

  it('resets to 1 on a 2+ day gap', () => {
    const r = tickStreak(day('2026-05-20'), 10, day('2026-05-23'));
    expect(r.streakDays).toBe(1);
    expect(r.ticked).toBe(true);
  });

  it('resets to 1 if the clock skews backwards', () => {
    const r = tickStreak(day('2026-05-23'), 4, day('2026-05-20'));
    expect(r.streakDays).toBe(1);
    expect(r.ticked).toBe(true);
  });
});
