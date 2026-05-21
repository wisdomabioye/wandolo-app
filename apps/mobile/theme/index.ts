// Roamer mobile theme — Saffron & Slate via Unistyles v3.
// Import this file once at the top of `src/app/_layout.tsx` before any UI imports.
//
// Side effect: configures Unistyles' StyleSheet registry with our themes and
// breakpoints. Importing more than once is a no-op (Unistyles guards against it).

import { StyleSheet } from 'react-native-unistyles';
import { breakpoints } from '@roamer/tokens';
import { lightTheme, darkTheme, type AppTheme } from './themes';

type AppBreakpoints = typeof breakpoints;
type AppThemes = {
  light: AppTheme;
  dark: AppTheme;
};

declare module 'react-native-unistyles' {
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  export interface UnistylesBreakpoints extends AppBreakpoints {}
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  export interface UnistylesThemes extends AppThemes {}
}

StyleSheet.configure({
  themes: {
    light: lightTheme,
    dark: darkTheme,
  },
  breakpoints,
  settings: {
    adaptiveThemes: true,
  },
});

export { lightTheme, darkTheme };
export * from './themes';
export * from '@roamer/tokens';
