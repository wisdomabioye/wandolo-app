// The four product pillars, lifted verbatim from `01-OVERVIEW.md §5`. Single
// source for the N-03 features grid (and any future page that lists them).

export type PillarIcon = 'explore' | 'learn' | 'challenge' | 'progress';

export interface Pillar {
  icon: PillarIcon;
  /** Pillar name as shown on the card. */
  title: string;
  /** One-sentence description (the pillar's stated purpose). */
  description: string;
}

export const PILLARS: readonly Pillar[] = [
  {
    icon: 'explore',
    title: 'Explore',
    description: 'Spark curiosity with an interactive globe, country profiles, and a daily discovery.',
  },
  {
    icon: 'learn',
    title: 'Learn',
    description: 'Curated learning paths and fascinating facts — memorable, never a Wikipedia dump.',
  },
  {
    icon: 'challenge',
    title: 'Challenge',
    description: 'Reinforce what you learn with quick challenges, weekly quizzes, and leaderboards.',
  },
  {
    icon: 'progress',
    title: 'Progress',
    description: 'Stay motivated with a personal journal, achievements, XP, levels, and stats.',
  },
] as const;
