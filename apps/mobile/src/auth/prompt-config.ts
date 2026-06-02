// Trigger-specific copy + analytics names for the sign-in prompt modal.
// Single source — `<SignInPromptModal trigger={X} />` looks up here.

import type { SignInPromptTrigger } from './prompt-controller';

export interface SignInPromptCopy {
  title: string;
  description: string;
  primaryLabel: string;
}

export const SIGN_IN_PROMPT_COPY: Record<SignInPromptTrigger, SignInPromptCopy> = {
  'after-3-explorations': {
    title: 'Save your progress',
    description:
      "You've explored 3 countries — sign in to sync your journey across devices.",
    primaryLabel: 'Sign in to save',
  },
  'leaderboard-view': {
    title: 'Join the leaderboard',
    description: 'Sign in to compete on the global leaderboard and see your rank.',
    primaryLabel: 'Sign in to compete',
  },
  'league-join': {
    title: 'Join a league',
    description: 'Sign in and earn XP this week to compete against explorers in your division.',
    primaryLabel: 'Sign in to compete',
  },
  'premium-attempt': {
    title: 'Sign in to upgrade',
    description: "Sign in first so we can link Wandolo Premium to your account.",
    primaryLabel: 'Sign in to upgrade',
  },
  'level-3': {
    title: 'Hold on to your progress',
    description: 'You hit Level 3! Sign in to make sure your levels stick around.',
    primaryLabel: 'Sign in to save my level',
  },
  'streak-7-days': {
    title: 'Protect your 7-day streak',
    description:
      "A week of daily exploring! Sign in so a lost phone doesn't lose your streak.",
    primaryLabel: 'Sign in to protect',
  },
  'save-progress': {
    title: 'Save your progress',
    description:
      'Sign in with Google or Apple to sync your XP, streaks, and journal across devices — your journey is preserved.',
    primaryLabel: 'Sign in to save',
  },
} as const;
