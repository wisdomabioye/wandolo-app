// Level thresholds + titles per `07-GAMIFICATION §3`. The cumulative-XP
// table is the canonical mapping; `calculateLevel` is the only function the
// API needs at runtime award path.
//
// I-02.

/** Level table: cumulative XP required to *reach* each level. Lvl 1 = 0 XP. */
export const LEVEL_TABLE = [
  { level: 1, cumulativeXp: 0, title: 'Curious Traveler' },
  { level: 2, cumulativeXp: 100, title: 'Curious Traveler' },
  { level: 3, cumulativeXp: 250, title: 'Curious Traveler' },
  { level: 4, cumulativeXp: 500, title: 'Curious Traveler' },
  { level: 5, cumulativeXp: 800, title: 'Globe Trotter' },
  { level: 6, cumulativeXp: 1200, title: 'Globe Trotter' },
  { level: 7, cumulativeXp: 1700, title: 'Globe Trotter' },
  { level: 8, cumulativeXp: 2300, title: 'Globe Trotter' },
  { level: 9, cumulativeXp: 3000, title: 'World Explorer' },
  { level: 10, cumulativeXp: 3800, title: 'World Explorer' },
  { level: 11, cumulativeXp: 4700, title: 'World Explorer' },
  { level: 12, cumulativeXp: 5700, title: 'World Explorer' },
  { level: 13, cumulativeXp: 6800, title: 'Geography Master' },
  { level: 14, cumulativeXp: 8000, title: 'Geography Master' },
  { level: 15, cumulativeXp: 9300, title: 'Geography Master' },
  { level: 16, cumulativeXp: 10700, title: 'Geography Master' },
  { level: 17, cumulativeXp: 12200, title: 'Atlas Legend' },
  { level: 18, cumulativeXp: 13800, title: 'Atlas Legend' },
  { level: 19, cumulativeXp: 15500, title: 'Atlas Legend' },
  { level: 20, cumulativeXp: 17300, title: 'Atlas Legend' },
] as const;

export const MAX_LEVEL = LEVEL_TABLE[LEVEL_TABLE.length - 1]!.level;

/** Compute current level for a total-XP value. Caps at MAX_LEVEL. */
export function calculateLevel(totalXp: number): number {
  if (totalXp <= 0) return 1;
  for (let i = LEVEL_TABLE.length - 1; i >= 0; i--) {
    if (totalXp >= LEVEL_TABLE[i]!.cumulativeXp) return LEVEL_TABLE[i]!.level;
  }
  return 1;
}

/** Title for a given level — clamps to 1..MAX_LEVEL. */
export function titleForLevel(level: number): string {
  const clamped = Math.min(MAX_LEVEL, Math.max(1, Math.floor(level)));
  return LEVEL_TABLE[clamped - 1]!.title;
}

/** Did a transition from `previousXp` to `newXp` cross a level boundary? */
export function levelUpResult(
  previousXp: number,
  newXp: number,
): { leveledUp: boolean; previousLevel: number; newLevel: number } {
  const previousLevel = calculateLevel(previousXp);
  const newLevel = calculateLevel(newXp);
  return { leveledUp: newLevel > previousLevel, previousLevel, newLevel };
}
