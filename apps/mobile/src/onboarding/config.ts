// Shared constants for the onboarding flow. Single source of truth so
// PagerDots, navigation, and analytics all agree on the screen count.

export const ONBOARDING_PAGER_COUNT = 4;

/** Stable screen ids used for routing + (future) PostHog event payloads. */
export const ONBOARDING_SCREENS = ['welcome', 'discover', 'challenge', 'signin'] as const;
export type OnboardingScreen = (typeof ONBOARDING_SCREENS)[number];
