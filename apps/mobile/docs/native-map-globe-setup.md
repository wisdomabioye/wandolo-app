# Native map + globe setup (#119 K-03, #113 Phase G)

These two features ship as **WIP scaffolding**: every pure helper is written + unit-tested,
but the rendering layers import native deps that can't be installed/verified in the headless
sandbox. Follow this once on your machine to make them build + device-test them.

> After install, run `pnpm --filter @wandolo/mobile check-types` + `pnpm --filter @wandolo/mobile test`.
> Both should go green (the `globe-geo.test.ts` collect-failure clears once `d3-geo` resolves).

---

## What's already verified (dep-free, green now)

| File | Status |
| --- | --- |
| `src/lib/visited-filter.ts` (+ `.test.ts`, 4 tests) | ✅ pure Mapbox filter expression |
| `src/lib/globe-geo.ts` (+ `.test.ts`, 3 tests) | ✅ projection + hit-test (tests need `d3-geo`) |
| `src/config/env.ts` — `EXPO_PUBLIC_MAPBOX_TOKEN` | ✅ schema + lexical read |
| journal tab → `/journal-map` Map button | ✅ nav wired |

## What needs install + a device

| File | Imports (uninstalled) |
| --- | --- |
| `src/components/world-map.tsx`, `src/app/journal-map.tsx` | `@rnmapbox/maps` |
| `src/components/globe.tsx` | `@shopify/react-native-skia`, `d3-geo` |

---

## 1. Journal map view (#119) — Mapbox

```bash
npx expo install @rnmapbox/maps
```

**app.config.ts** — add the config plugin (Mapbox needs a native build, so a custom dev client,
not Expo Go):

```ts
plugins: [
  // …existing…
  ['@rnmapbox/maps', { RNMapboxMapsdownloadToken: process.env.MAPBOX_DOWNLOAD_TOKEN }],
],
```

**Env:**
- `MAPBOX_DOWNLOAD_TOKEN` — a **secret** token with the `DOWNLOADS:READ` scope (build-time only;
  goes in your shell / EAS secrets, *not* `EXPO_PUBLIC_*`).
- `EXPO_PUBLIC_MAPBOX_TOKEN` — a **public** token (default `pk.…` scope). The map screen falls
  back to an `EmptyState` hint when this is unset, so the app still runs without it.

```bash
npx expo prebuild --clean   # if bare/prebuild flow
npx expo run:ios            # or run:android — builds the dev client
```

Then open **Journal → Map** (top-right button). `world-map.tsx` highlights `country.code` from
your journal entries on Mapbox's built-in `country_boundaries` layer — no own geometry needed.

---

## 2. Interactive globe (#113) — Skia + d3-geo

```bash
npx expo install @shopify/react-native-skia d3-geo topojson-client
pnpm --filter @wandolo/mobile add -D @types/d3-geo @types/topojson-client @types/geojson
```

**G-02 asset — world admin-0 TopoJSON** (the only thing the globe still needs):

1. Grab Natural Earth admin-0 (1:110m) as TopoJSON, e.g. from
   `https://github.com/topojson/world-atlas` (`countries-110m.json`).
2. Ensure each feature carries an **ISO-3166-1 alpha-2** `code` in `properties` (world-atlas keys
   by numeric id — map it through a numeric→alpha-2 table at build time, or pick a source that
   already has alpha-2).
3. Drop it at `apps/mobile/assets/geo/countries-110m.json` and load + convert in the globe screen:

```ts
import { feature } from 'topojson-client';
import world from '@/assets/geo/countries-110m.json';
const features = feature(world, world.objects.countries).features as CountryFeature[];
```

Then render `<Globe size={…} features={features} highlighted={visitedCodes} onSelectCountry={…} />`.
`globe.tsx` projects with `d3-geo` orthographic (drag to rotate), converts each feature to an SVG
path → Skia `Path`, and hit-tests taps via `countryAtPoint` (the unit-tested core in `globe-geo.ts`).
The existing animated `GlobeStub` stays the zero-dep fallback for onboarding.

---

## ADR

Globe approach (Skia + d3-geo orthographic, OTA-able, device-gated) is **ADR-0004 (Proposed)**.
Confirm/Accept it once device perf is validated with the real TopoJSON asset.
