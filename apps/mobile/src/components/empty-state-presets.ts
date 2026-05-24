// Preset configurations for the 5 V1 empty-state cases per D-12 spec.
// Call sites import and spread: `<EmptyState {...EMPTY_STATE_PRESETS.journal} />`.
//
// Icons via lucide-react-native (vector, current). Copy is editable here
// without touching component code.

import { BookHeart, SearchX, WifiOff, Trophy, NotebookPen } from 'lucide-react-native';
import type { EmptyStateProps } from './empty-state';

type Preset = Pick<EmptyStateProps, 'Icon' | 'title' | 'description'>;

export const EMPTY_STATE_PRESETS = {
  /** Journal tab — user hasn't saved any countries yet. */
  journal: {
    Icon: BookHeart,
    title: 'Your journal is empty',
    description: "Save countries you've explored to come back to them anytime.",
  },
  /** Search returned no results — e.g., F-04 country search. */
  noSearchResults: {
    Icon: SearchX,
    title: 'No matches',
    description: 'Try a different name or filter.',
  },
  /** Network unreachable + no cached data — e.g., cold-start offline. */
  offline: {
    Icon: WifiOff,
    title: "You're offline",
    description: 'Reconnect to explore new countries. Saved journal entries still work.',
  },
  /** Trophy case — no achievements unlocked yet. */
  noAchievements: {
    Icon: Trophy,
    title: 'No badges yet',
    description: 'Explore your first country to start earning achievements.',
  },
  /** Journal note field — user hasn't written anything for this country. */
  noJournalNotes: {
    Icon: NotebookPen,
    title: 'No notes yet',
    description: 'Tap the pencil to write what you learned about this place.',
  },
} as const satisfies Record<string, Preset>;

export type EmptyStatePresetKey = keyof typeof EMPTY_STATE_PRESETS;
