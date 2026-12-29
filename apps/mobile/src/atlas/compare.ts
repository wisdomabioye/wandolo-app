// What can be said about two countries side by side.

import { formatNumber } from '@wandolo/shared';

export interface Sized {
  name: string;
  /** Missing in content published before areas were. */
  areaKm2?: number;
}

/** For example "923,768 km²" or "2.1 km²". */
export function formatArea(km2: number): string {
  return `${formatNumber(km2 < 10 ? Math.round(km2 * 10) / 10 : Math.round(km2))} km²`;
}

/** Which is larger and by how much; `null` without both areas. */
export function sizeVerdict(a: Sized, b: Sized): string | null {
  if (!a.areaKm2 || !b.areaKm2) return null;
  const [big, small] = a.areaKm2 >= b.areaKm2 ? [a, b] : [b, a];
  const times = big.areaKm2! / small.areaKm2!;
  if (times < 1.1) return `${a.name} and ${b.name} are about the same size.`;
  const rounded = times < 10 ? Math.round(times * 10) / 10 : Math.round(times);
  return `${big.name} is about ${formatNumber(rounded)} times the size of ${small.name}.`;
}
