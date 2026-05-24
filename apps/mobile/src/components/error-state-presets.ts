// Preset configurations for the 4 V1 error-state cases per D-13 spec.
// Each entry is `Pick<ErrorStateProps, 'Icon' | 'title' | 'description'>` —
// CTA `action`/`secondaryAction` are wired at the call site (where the
// retry handler / re-auth navigation lives).

import {
  WifiOff,
  ServerCrash,
  MapPinOff,
  LogIn,
} from 'lucide-react-native';
import type { ErrorStateProps } from './error-state';

type Preset = Pick<ErrorStateProps, 'Icon' | 'title' | 'description'>;

export const ERROR_STATE_PRESETS = {
  /** Network unreachable mid-request (NETWORK_ERROR from `auth/api.ts`). */
  networkError: {
    Icon: WifiOff,
    title: "Can't connect",
    description: 'Check your internet connection and try again.',
  },
  /** API 5xx — backend is down or returning errors. */
  serverError: {
    Icon: ServerCrash,
    title: 'Something went wrong on our end',
    description: "We're on it. Try again in a moment.",
  },
  /** Country profile route hit a 404 — bad share link, deleted catalog row. */
  countryNotFound: {
    Icon: MapPinOff,
    title: "We can't find that country",
    description: 'The link may be outdated or the country was removed.',
  },
  /** JWT expired (AUTH_EXPIRED envelope from any authenticated route). */
  authExpired: {
    Icon: LogIn,
    title: 'Sign in again',
    description: 'Your session expired. Sign in to keep your progress.',
  },
} as const satisfies Record<string, Preset>;

export type ErrorStatePresetKey = keyof typeof ERROR_STATE_PRESETS;
