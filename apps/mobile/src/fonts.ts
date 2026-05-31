// Custom font loading. Per D-02 spec — Instrument Serif (display), Geist
// (body), Geist Mono (code/numerics). Font family strings live in
// `@wandolo/tokens` (typography.fonts.{display,body,mono}); this module is
// responsible only for telling Expo where the .ttf files are on disk.
//
// ─── Placeholder state ────────────────────────────────────────────────────
// The .ttf files are NOT yet committed to the repo (font binaries are
// content assets, not code). When you have them:
//
//   1. Drop the files into `assets/fonts/` with the EXACT filenames listed
//      in `FONT_MAP` below — they must match `@wandolo/tokens` fontFamily
//      strings.
//   2. Uncomment the FONT_MAP entries so `useFonts` actually loads them.
//
// Until then, this exports an empty map: `useFonts({})` resolves immediately
// `loaded=true`, and RN's <Text> falls back to system fonts at runtime —
// app still works for visual QA, just not pixel-perfect.

import { useFonts as useExpoFonts } from 'expo-font';

/**
 * Font filename → require() pair. Filenames intentionally match the
 * `fontFamily` strings in `@wandolo/tokens/typography.fonts.*`.
 *
 * Uncomment the entries when the .ttf files land in `assets/fonts/`.
 */
export const FONT_MAP: Record<string, number> = {
  // 'InstrumentSerif-Regular': require('../assets/fonts/InstrumentSerif-Regular.ttf'),
  // 'InstrumentSerif-Italic':  require('../assets/fonts/InstrumentSerif-Italic.ttf'),
  // 'Geist-Regular':           require('../assets/fonts/Geist-Regular.ttf'),
  // 'Geist-Medium':            require('../assets/fonts/Geist-Medium.ttf'),
  // 'Geist-SemiBold':          require('../assets/fonts/Geist-SemiBold.ttf'),
  // 'Geist-Bold':              require('../assets/fonts/Geist-Bold.ttf'),
  // 'GeistMono-Regular':       require('../assets/fonts/GeistMono-Regular.ttf'),
  // 'GeistMono-Medium':        require('../assets/fonts/GeistMono-Medium.ttf'),
};

/**
 * Hook returning `[loaded, error]`. Empty `FONT_MAP` resolves
 * synchronously to `loaded=true` (expo-font handles the empty case).
 */
export function useAppFonts(): [boolean, Error | null] {
  const [loaded, error] = useExpoFonts(FONT_MAP);
  return [loaded, error];
}
