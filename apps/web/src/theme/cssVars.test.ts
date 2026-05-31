import { describe, expect, it, vi } from 'vitest';
import { colors } from '@wandolo/tokens';
import { darkVars, installThemeSync, lightVars, toVars } from './cssVars';

describe('toVars', () => {
  it('maps scheme colors onto --app-* properties', () => {
    const vars = toVars(colors.light);
    expect(vars['--app-bg']).toBe(colors.light.surface.background);
    expect(vars['--app-brand']).toBe(colors.light.brand.primary);
    expect(vars['--app-ink']).toBe(colors.light.content.primary);
  });

  it('light and dark differ on the brand color', () => {
    expect(lightVars['--app-brand']).not.toBe(darkVars['--app-brand']);
  });
});

describe('installThemeSync', () => {
  function fakeWindow(prefersDark: boolean) {
    const props: Record<string, string> = {};
    let colorScheme = '';
    const listeners: Array<(e: MediaQueryListEvent) => void> = [];
    const mql = {
      matches: prefersDark,
      addEventListener: (_: string, cb: (e: MediaQueryListEvent) => void) => listeners.push(cb),
      removeEventListener: vi.fn(),
    };
    const win = {
      matchMedia: () => mql,
      document: {
        documentElement: {
          style: {
            setProperty: (k: string, v: string) => {
              props[k] = v;
            },
            set colorScheme(v: string) {
              colorScheme = v;
            },
            get colorScheme() {
              return colorScheme;
            },
          },
        },
      },
    } as unknown as Window;
    return { win, props, getColorScheme: () => colorScheme, fireChange: (m: boolean) => listeners.forEach((cb) => cb({ matches: m } as MediaQueryListEvent)) };
  }

  it('applies light vars when OS prefers light', () => {
    const { win, props, getColorScheme } = fakeWindow(false);
    installThemeSync(win);
    expect(props['--app-bg']).toBe(lightVars['--app-bg']);
    expect(getColorScheme()).toBe('light');
  });

  it('applies dark vars when OS prefers dark, and reacts to changes', () => {
    const { win, props, getColorScheme, fireChange } = fakeWindow(true);
    installThemeSync(win);
    expect(props['--app-bg']).toBe(darkVars['--app-bg']);
    expect(getColorScheme()).toBe('dark');

    fireChange(false);
    expect(props['--app-bg']).toBe(lightVars['--app-bg']);
    expect(getColorScheme()).toBe('light');
  });

  it('returns a disposer that detaches the listener', () => {
    const removeSpy = vi.fn();
    const mql = {
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: removeSpy,
    };
    const win = {
      matchMedia: () => mql,
      document: { documentElement: { style: { setProperty: vi.fn(), colorScheme: '' } } },
    } as unknown as Window;
    const dispose = installThemeSync(win);
    expect(typeof dispose).toBe('function');
    dispose();
    expect(removeSpy).toHaveBeenCalledTimes(1);
  });
});
