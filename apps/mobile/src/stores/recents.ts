// Recently viewed countries — Zustand store backed by MMKV.
//
// Why a store and not raw MMKV reads in render: tab navigation preserves
// screen state, so a render-time `getRecentCountries()` on Discover snapshots
// the rail at first mount and never updates. Subscribing via Zustand makes
// the rail react to additions from `app/country/[code].tsx` immediately.

import { create } from 'zustand';
import { CONTINENTS, type Continent } from '@wandolo/shared';
import { mmkv } from '../storage/mmkv';
import { MMKV_KEYS } from '../storage/keys';

export const MAX_RECENT = 10;

export interface RecentCountry {
  id: string;
  code: string;
  name: string;
  continent: Continent;
  heroImageUrl: string | null;
  flagUrl: string | null;
}

interface RecentsState {
  items: RecentCountry[];
  /** Replace the list from disk — call once on app boot, after MMKV init. */
  hydrate(): void;
  /** Add (or move to front) a country; persists to MMKV synchronously. */
  add(country: RecentCountry): void;
  /** Drop the list. */
  clear(): void;
}

function readFromDisk(): RecentCountry[] {
  const raw = mmkv().getString(MMKV_KEYS.recentCountries);
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isRecentCountry);
  } catch {
    return [];
  }
}

function writeToDisk(items: RecentCountry[]): void {
  mmkv().set(MMKV_KEYS.recentCountries, JSON.stringify(items));
}

export const useRecentsStore = create<RecentsState>((set, get) => ({
  items: [],
  hydrate: () => set({ items: readFromDisk() }),
  add: (country) => {
    const filtered = get().items.filter((c) => c.id !== country.id);
    const next = [country, ...filtered].slice(0, MAX_RECENT);
    writeToDisk(next);
    set({ items: next });
  },
  clear: () => {
    mmkv().remove(MMKV_KEYS.recentCountries);
    set({ items: [] });
  },
}));

function isRecentCountry(v: unknown): v is RecentCountry {
  if (typeof v !== 'object' || v === null) return false;
  const c = v as Record<string, unknown>;
  return (
    typeof c.id === 'string' &&
    typeof c.code === 'string' &&
    typeof c.name === 'string' &&
    typeof c.continent === 'string' &&
    (CONTINENTS as readonly string[]).includes(c.continent) &&
    (typeof c.heroImageUrl === 'string' || c.heroImageUrl === null) &&
    (typeof c.flagUrl === 'string' || c.flagUrl === null)
  );
}
