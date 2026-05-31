import { describe, expect, it } from 'vitest';
import { fakeUser } from '../__tests__/fixtures/user';
import { resolveAccountMode, resolveProfileSubtitle } from './profile-account-mode';

describe('resolveAccountMode', () => {
  it('null user → none (the transient sign-out hand-off)', () => {
    expect(resolveAccountMode(null, false)).toBe('none');
    expect(resolveAccountMode(null, true)).toBe('none');
  });

  it('user + isAnonymous → anonymous', () => {
    expect(resolveAccountMode(fakeUser({ authProvider: 'anonymous' }), true)).toBe('anonymous');
  });

  it('user + !isAnonymous → signed-in', () => {
    expect(resolveAccountMode(fakeUser(), false)).toBe('signed-in');
  });
});

describe('resolveProfileSubtitle', () => {
  it('signed-in: displayName → email → "Signed in" fallback', () => {
    expect(resolveProfileSubtitle(fakeUser({ displayName: 'Wisdom' }), false)).toBe('Wisdom');
    expect(
      resolveProfileSubtitle(fakeUser({ displayName: null, email: 'x@y.com' }), false),
    ).toBe('x@y.com');
    expect(
      resolveProfileSubtitle(fakeUser({ displayName: null, email: null }), false),
    ).toBe('Signed in');
  });

  it('anonymous: displayName if set, else "Anonymous explorer"', () => {
    expect(
      resolveProfileSubtitle(fakeUser({ authProvider: 'anonymous', displayName: 'Nomad' }), true),
    ).toBe('Nomad');
    expect(
      resolveProfileSubtitle(fakeUser({ authProvider: 'anonymous', displayName: null }), true),
    ).toBe('Anonymous explorer');
  });

  it('none (null user) → "Anonymous explorer"', () => {
    expect(resolveProfileSubtitle(null, false)).toBe('Anonymous explorer');
    expect(resolveProfileSubtitle(null, true)).toBe('Anonymous explorer');
  });

  it('NEVER returns "Signed in" for an anonymous or null user (the bug)', () => {
    const cases: [ReturnType<typeof fakeUser> | null, boolean][] = [
      [null, false],
      [null, true],
      [fakeUser({ authProvider: 'anonymous', displayName: null }), true],
      [fakeUser({ authProvider: 'anonymous', displayName: 'Nomad' }), true],
    ];
    for (const [u, anon] of cases) {
      expect(resolveProfileSubtitle(u, anon)).not.toBe('Signed in');
    }
  });
});
