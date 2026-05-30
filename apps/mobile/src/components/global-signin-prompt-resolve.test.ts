import { describe, expect, it } from 'vitest';
import { resolveGlobalPrompt } from './global-signin-prompt-resolve';

describe('resolveGlobalPrompt', () => {
  it('shows when visible + trigger + anonymous', () => {
    const r = resolveGlobalPrompt({
      visible: true,
      trigger: 'level-3',
      isUserInitiated: false,
      isAnonymous: true,
    });
    expect(r).toEqual({ show: true, trigger: 'level-3', recordDismissals: true });
  });

  it('skips when not visible', () => {
    expect(
      resolveGlobalPrompt({
        visible: false,
        trigger: 'level-3',
        isUserInitiated: false,
        isAnonymous: true,
      }).show,
    ).toBe(false);
  });

  it('skips when trigger is null (defense — store should not allow but be safe)', () => {
    expect(
      resolveGlobalPrompt({
        visible: true,
        trigger: null,
        isUserInitiated: false,
        isAnonymous: true,
      }).show,
    ).toBe(false);
  });

  it('skips when user has already upgraded (isAnonymous=false) — prevents stale post-success content', () => {
    expect(
      resolveGlobalPrompt({
        visible: true,
        trigger: 'level-3',
        isUserInitiated: false,
        isAnonymous: false,
      }).show,
    ).toBe(false);
  });

  it('passes recordDismissals=false when user-initiated (Profile CTA path)', () => {
    expect(
      resolveGlobalPrompt({
        visible: true,
        trigger: 'after-3-explorations',
        isUserInitiated: true,
        isAnonymous: true,
      }),
    ).toEqual({
      show: true,
      trigger: 'after-3-explorations',
      recordDismissals: false,
    });
  });

  it('passes recordDismissals=true when ambient (cooldown counter applies)', () => {
    expect(
      resolveGlobalPrompt({
        visible: true,
        trigger: 'streak-7-days',
        isUserInitiated: false,
        isAnonymous: true,
      }).recordDismissals,
    ).toBe(true);
  });
});
