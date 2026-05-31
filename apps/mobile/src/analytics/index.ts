// O-05 / O-06 — Mobile analytics adapter. V1 = no-op; a future stage swaps
// in the PostHog SDK without touching call sites.
//
// Strict typing: `track(EVENT, props)` requires the props shape declared in
// `@wandolo/shared/analytics/events.ts`. Adding a new event/property without
// updating the shared map is a compile error — catches drift between
// platforms.

import type { AnalyticsEventProps } from '@wandolo/shared';

export type AnalyticsAdapter = <K extends keyof AnalyticsEventProps>(
  event: K,
  props: AnalyticsEventProps[K],
) => void;

const noopAdapter: AnalyticsAdapter = () => {
  // intentional no-op — see file header.
};

let adapter: AnalyticsAdapter = noopAdapter;

/** Wire a real adapter (e.g., PostHog) at app boot. Returns the prior one. */
export function setAnalyticsAdapter(next: AnalyticsAdapter): AnalyticsAdapter {
  const prev = adapter;
  adapter = next;
  return prev;
}

/** Type-safe event capture. */
export function track<K extends keyof AnalyticsEventProps>(
  event: K,
  props: AnalyticsEventProps[K],
): void {
  adapter(event, props);
}
