// MMKV-backed "recent searches" list (F-08). Max 5, most-recent-first,
// dedupe on case-insensitive match.

import { mmkv } from './mmkv';
import { MMKV_KEYS } from './keys';

export const MAX_RECENT_SEARCHES = 5;

export function getRecentSearches(): string[] {
  const raw = mmkv().getString(MMKV_KEYS.recentSearches);
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((v): v is string => typeof v === 'string');
  } catch {
    return [];
  }
}

export function addRecentSearch(query: string): string[] {
  const trimmed = query.trim();
  if (!trimmed) return getRecentSearches();
  const lower = trimmed.toLowerCase();
  const existing = getRecentSearches().filter((q) => q.toLowerCase() !== lower);
  const next = [trimmed, ...existing].slice(0, MAX_RECENT_SEARCHES);
  mmkv().set(MMKV_KEYS.recentSearches, JSON.stringify(next));
  return next;
}

export function clearRecentSearches(): void {
  mmkv().remove(MMKV_KEYS.recentSearches);
}
