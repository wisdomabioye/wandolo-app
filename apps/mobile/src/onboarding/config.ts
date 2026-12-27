// Shared constants for the onboarding flow. Single source of truth so
// PagerDots, navigationall agree on the screen count.

export const ONBOARDING_PAGER_COUNT = 4;

/** Stable screen ids used for routing. */
export const ONBOARDING_SCREENS = ['welcome', 'discover', 'challenge', 'start'] as const;
export type OnboardingScreen = (typeof ONBOARDING_SCREENS)[number];
