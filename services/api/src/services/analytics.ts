// Analytics dispatcher for the API. V1 implementation writes to the
// request logger so events are visible in pino output; a future stage
// swaps in a real PostHog server-side adapter without changing call sites.
//
// Strict typing per `@wandolo/shared/analytics/events.ts`.

import type { FastifyRequest } from 'fastify';
import type { AnalyticsEventProps } from '@wandolo/shared';

export interface ApiAnalyticsAdapter {
  <K extends keyof AnalyticsEventProps>(
    req: FastifyRequest,
    event: K,
    props: AnalyticsEventProps[K],
  ): void;
}

const defaultAdapter: ApiAnalyticsAdapter = (req, event, props) => {
  // `req.log.info` keeps the events in the same stream as the request log
  // line so it's easy to correlate. The `analytics: true` flag lets downstream
  // log shippers (Loki etc.) route into a dedicated stream.
  req.log.info({ analytics: true, event, props }, 'analytics');
};

let adapter: ApiAnalyticsAdapter = defaultAdapter;

export function setApiAnalyticsAdapter(next: ApiAnalyticsAdapter): ApiAnalyticsAdapter {
  const prev = adapter;
  adapter = next;
  return prev;
}

export function trackEvent<K extends keyof AnalyticsEventProps>(
  req: FastifyRequest,
  event: K,
  props: AnalyticsEventProps[K],
): void {
  adapter(req, event, props);
}
