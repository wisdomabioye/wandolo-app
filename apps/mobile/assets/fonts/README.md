# Font assets

Drop these `.ttf` files here and uncomment the matching entries in
`src/fonts.ts` so `useAppFonts()` actually loads them. Until then the app
falls back to system fonts at runtime — visually wrong but app still runs.

## Required files

| Family | Files | Source |
|---|---|---|
| **Instrument Serif** (display) | `InstrumentSerif-Regular.ttf`, `InstrumentSerif-Italic.ttf` | Google Fonts → https://fonts.google.com/specimen/Instrument+Serif |
| **Geist** (body) | `Geist-Regular.ttf`, `Geist-Medium.ttf`, `Geist-SemiBold.ttf`, `Geist-Bold.ttf` | Vercel → https://vercel.com/font / https://github.com/vercel/geist-font |
| **Geist Mono** (numerics/code) | `GeistMono-Regular.ttf`, `GeistMono-Medium.ttf` | Vercel (same package) |

## Why the placeholder pattern

Font binaries are content assets (~50–200 KB each); they're managed
alongside other brand assets rather than committed via `pnpm install`.
The font family strings in `@wandolo/tokens` (`typography.fonts.{display,
body,mono}`) match the filename stems above exactly, so RN's `<Text
style={{ fontFamily: 'Geist-Regular' }}>` resolves correctly once the
files are bundled.

## Verification on real device

After dropping files + uncommenting `FONT_MAP`:

1. `pnpm -F @wandolo/mobile start` — start Metro
2. Open on a real device per session-3 directive
3. Visual check: display headings should be serif (Instrument), body text
   sans-serif (Geist), code/numerics monospaced (Geist Mono)

If text falls back to system fonts after enabling, check:
- Filenames are EXACTLY as listed above (case-sensitive on iOS device)
- `require()` paths in `src/fonts.ts` point at this dir
- Metro restarted after adding files (asset cache is sticky)
