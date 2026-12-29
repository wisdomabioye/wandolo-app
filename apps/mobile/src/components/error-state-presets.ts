// Preset configurations for the V1 error-state cases per D-13 spec.
// Each entry is `Pick<ErrorStateProps, 'Icon' | 'title' | 'description'>` —
// CTA `action`/`secondaryAction` are wired at the call site (where the
// retry handler lives).

import { AlertTriangle, MapPinOff } from 'lucide-react-native';
import type { ErrorStateProps } from './error-state';

type Preset = Pick<ErrorStateProps, 'Icon' | 'title' | 'description'>;

export const ERROR_STATE_PRESETS = {
  /** Something that should have loaded from the device didn't. */
  loadFailed: {
    Icon: AlertTriangle,
    title: 'Something went wrong',
    description: 'Try again in a moment.',
  },
  collectionNotFound: {
    Icon: MapPinOff,
    title: "We can't find that collection",
    description: 'The link may be outdated or the collection was removed.',
  },
  /** Country profile route hit a 404 — bad share link, deleted catalog row. */
  countryNotFound: {
    Icon: MapPinOff,
    title: "We can't find that country",
    description: 'The link may be outdated or the country was removed.',
  },
} as const satisfies Record<string, Preset>;

export type ErrorStatePresetKey = keyof typeof ERROR_STATE_PRESETS;
