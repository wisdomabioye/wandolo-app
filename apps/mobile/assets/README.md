# Mobile asset checklist

Assets the user needs to provide (we ship Expo scaffold placeholders for
visual QA; replace before App Store / Play submission).

## Icons + splash

| File | Spec | Notes |
|---|---|---|
| `images/icon.png` | 1024×1024 PNG, no alpha, no transparency | Master app icon — Expo generates iOS variants from this. |
| `images/android-icon-foreground.png` | 432×432 PNG, full-bleed safe-area | Adaptive icon foreground. |
| `images/android-icon-background.png` | 432×432 PNG | Adaptive icon background — solid Saffron/Persimmon `#E15A1F` per brand. |
| `images/android-icon-monochrome.png` | 432×432 monochrome PNG | Themed-icon for Android 13+. |
| `images/splash-icon.png` | 76px logo, transparent | Centered on `#E15A1F` background. |
| `images/favicon.png` | 48×48 PNG | Web favicon. |

## Fonts

See `fonts/README.md` — 8 `.ttf` files for Instrument Serif + Geist + Geist Mono.

## Where the values come from

App name, bundle id, deep-link scheme, splash background: all read from
`@wandolo/config/brand` via `app.config.ts`. To change any of these,
edit `packages/config/src/brand.ts` (single source of truth).
