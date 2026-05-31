// Bridges the shared `@wandolo/tokens` palette into CSS custom properties so
// the web app's Tailwind theme reads the SAME hex values as mobile — the only
// place raw colors live is the tokens package (no hardcoding/drift on web).
//
// `index.css` maps Tailwind color utilities (`bg-bg`, `text-ink`, …) to these
// `--app-*` variables via `@theme inline`; `installThemeSync` sets them on
// :root and flips light/dark with the OS preference.

import { colors } from '@wandolo/tokens';

type Scheme = (typeof colors)['light'];

/** The CSS custom properties Tailwind's theme references. */
export type ThemeVars = Record<string, string>;

/** Map a semantic color scheme to the `--app-*` variables. */
export function toVars(s: Scheme): ThemeVars {
  return {
    '--app-bg': s.surface.background,
    '--app-bg-alt': s.surface.backgroundAlt,
    '--app-card': s.surface.card,
    '--app-card-elevated': s.surface.cardElevated,
    '--app-ink': s.content.primary,
    '--app-ink-2': s.content.secondary,
    '--app-ink-3': s.content.tertiary,
    '--app-brand': s.brand.primary,
    '--app-brand-pressed': s.brand.primaryPressed,
    '--app-brand-surface': s.brand.primarySurface,
    '--app-on-brand': s.brand.onPrimary,
    '--app-border': s.border.default,
    '--app-border-strong': s.border.strong,
  };
}

export const lightVars = toVars(colors.light);
export const darkVars = toVars(colors.dark);

/**
 * Apply the scheme matching the OS preference and keep it in sync. Returns a
 * disposer that detaches the media-query listener. Safe to call before React
 * mounts (avoids a flash of unstyled colors on first paint).
 */
export function installThemeSync(win: Window = window): () => void {
  const root = win.document.documentElement;
  const apply = (dark: boolean): void => {
    const vars = dark ? darkVars : lightVars;
    for (const [key, value] of Object.entries(vars)) {
      root.style.setProperty(key, value);
    }
    root.style.colorScheme = dark ? 'dark' : 'light';
  };
  const mq = win.matchMedia('(prefers-color-scheme: dark)');
  apply(mq.matches);
  const onChange = (e: MediaQueryListEvent): void => apply(e.matches);
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
}
