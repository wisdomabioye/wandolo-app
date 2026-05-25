import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FastifyRequest } from 'fastify';
import { setApiAnalyticsAdapter, trackEvent } from './analytics.js';

afterEach(() => {
  setApiAnalyticsAdapter(() => undefined);
});

function fakeReq() {
  const log = { info: vi.fn() };
  return { log } as unknown as FastifyRequest;
}

describe('API analytics adapter', () => {
  it('default adapter logs to req.log.info with analytics:true flag', () => {
    // Reinstall default for this test.
    setApiAnalyticsAdapter((req, event, props) => {
      req.log.info({ analytics: true, event, props }, 'analytics');
    });
    const req = fakeReq();
    trackEvent(req, 'xp_earned', { amount: 10, source: 'explore' });
    expect(req.log.info).toHaveBeenCalledOnce();
    const [meta, msg] = (req.log.info as ReturnType<typeof vi.fn>).mock.calls[0]!;
    expect(meta).toMatchObject({
      analytics: true,
      event: 'xp_earned',
      props: { amount: 10, source: 'explore' },
    });
    expect(msg).toBe('analytics');
  });

  it('custom adapter overrides default', () => {
    const mock = vi.fn();
    setApiAnalyticsAdapter(mock);
    trackEvent(fakeReq(), 'achievement_unlocked', { slug: 'first-steps' });
    expect(mock).toHaveBeenCalledOnce();
  });

  it('returns previous adapter from setter so callers can restore', () => {
    const a = vi.fn();
    const prev = setApiAnalyticsAdapter(a);
    const b = vi.fn();
    setApiAnalyticsAdapter(b);
    setApiAnalyticsAdapter(prev);
    trackEvent(fakeReq(), 'signed_out', {});
    expect(a).not.toHaveBeenCalled();
    expect(b).not.toHaveBeenCalled();
  });
});
