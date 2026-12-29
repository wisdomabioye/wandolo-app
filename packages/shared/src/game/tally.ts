// Counting up which of a player's things comes first.

/** The key counted more than any other; `null` on a tie or with nothing. */
export function clearLeader<K>(counts: ReadonlyMap<K, number>): K | null {
  const [first, second] = [...counts].sort(([, a], [, b]) => b - a);
  return first && first[1] > (second?.[1] ?? 0) ? first[0] : null;
}
