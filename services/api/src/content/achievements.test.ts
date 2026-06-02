// E-11 — guards the authored achievement catalog (`content/achievements.json`):
// schema-valid, matches the 07-GAMIFICATION.md §4 spec counts, and — the part
// that prevents a false flag — every row is actually UNLOCKABLE by the live
// evaluator. `continent_complete` / `custom` criteria return false in V1
// (deferred to I-06), so authoring one would be dead content; this test fails
// if any achievement can never unlock.

import { promises as fs } from 'node:fs';
import path from 'node:path';
import { describe, expect, it, beforeAll } from 'vitest';
import { NewAchievementSchema, type Achievement } from '@wandolo/shared';
import { isCriteriaMet, type UserStatsSnapshot } from '../services/achievementCheck.js';

const FILE = path.resolve(process.cwd(), 'content/achievements.json');

let raw: unknown[];
let achievements: ReturnType<typeof NewAchievementSchema.parse>[];

beforeAll(async () => {
  raw = JSON.parse(await fs.readFile(FILE, 'utf8'));
  achievements = raw.map((r) => NewAchievementSchema.parse(r));
});

// A snapshot that exceeds every numeric threshold — used to prove unlockability.
const MAXED: UserStatsSnapshot = {
  countriesExplored: 1000,
  challengesCompleted: 1000,
  perfectScores: 1000,
  streakDays: 1000,
  continentsTouched: ['Africa', 'Asia', 'Europe', 'North America', 'South America', 'Oceania'],
  totalStars: 1000,
  countriesMastered: 1000,
};

describe('achievements.json', () => {
  it('is a JSON array of exactly the 21 V1 achievements', () => {
    expect(Array.isArray(raw)).toBe(true);
    expect(achievements).toHaveLength(21);
  });

  it('every row validates against NewAchievementSchema', () => {
    // beforeAll already parsed; assert no row was dropped and shapes are sound.
    expect(achievements).toHaveLength(raw.length);
  });

  it('slugs and sortOrders are unique', () => {
    const slugs = achievements.map((a) => a.slug);
    const orders = achievements.map((a) => a.sortOrder);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(new Set(orders).size).toBe(orders.length);
  });

  it('matches the V1 category distribution (exploration 5 / challenges 8 / streaks 4 / milestones 4)', () => {
    const count = (c: string) => achievements.filter((a) => a.category === c).length;
    expect(count('exploration')).toBe(5);
    expect(count('challenges')).toBe(8);
    expect(count('streaks')).toBe(4);
    expect(count('milestones')).toBe(4);
  });

  it('every tier in use is a valid achievement tier', () => {
    const valid = new Set(['bronze', 'silver', 'gold', 'platinum', 'diamond']);
    for (const a of achievements) {
      expect(valid.has(a.tier ?? ''), `${a.slug} has invalid tier ${a.tier}`).toBe(true);
    }
  });

  it('every achievement is unlockable by the live evaluator (no dead criteria)', () => {
    for (const a of achievements) {
      const ach = { ...a, id: '00000000-0000-0000-0000-000000000000' } as Achievement;
      expect(isCriteriaMet(ach, MAXED), `${a.slug} can never unlock`).toBe(true);
    }
  });

  it('no achievement unlocks from a zero-progress snapshot (thresholds are positive)', () => {
    const zero: UserStatsSnapshot = {
      countriesExplored: 0,
      challengesCompleted: 0,
      perfectScores: 0,
      streakDays: 0,
      continentsTouched: [],
      totalStars: 0,
      countriesMastered: 0,
    };
    for (const a of achievements) {
      const ach = { ...a, id: '00000000-0000-0000-0000-000000000000' } as Achievement;
      expect(isCriteriaMet(ach, zero), `${a.slug} unlocks at zero progress`).toBe(false);
    }
  });
});
