# Native map + globe setup (#119 K-03, #113 Phase G)

The journal map (#119) and the interactive globe (#113) share **one** rendering
stack — `@shopify/react-native-skia` + `d3-geo` + a bundled world GeoJSON asset.
**No Mapbox, no Google, no API tokens, no billing account, fully offline.** The
map is a flat equal-area choropleth; the globe is the orthographic version of the
exact same data + helpers.

> **Dependency note:** Skia is the actively-maintained native GPU layer (the one
> piece where that matters). `d3-geo` is pure projection math — mature/feature-complete,
> not abandoned; nothing to rot. The geometry is **vendored GeoJSON from Natural
> Earth** (canonical source), so there's no archived `world-atlas` repo and no
> `topojson-client` decoder in the chain.

These ship as **WIP scaffolding**: every pure helper is written + unit-tested, but
the Skia rendering imports native deps that can't be installed/verified in the
headless sandbox. Do this once on your machine.

> After install: `pnpm --filter @wandolo/mobile check-types && pnpm --filter @wandolo/mobile test`
> should go fully green (the `globe-geo.test.ts` collect-failure clears once `d3-geo` resolves).

---

## What's already verified (dep-free, green now)

| File | Status |
| --- | --- |
| `src/lib/globe-geo.ts` (+ `.test.ts`, 5 tests) | ✅ orthographic + equal-area projections, tap hit-test |
| `src/components/country-paths.tsx` | ✅ shared geoPath→Skia fills (globe + map) |
| journal tab → `/journal-map` Map button | ✅ nav wired |

## What needs install + a device

| File | Imports (uninstalled) |
| --- | --- |
| `components/globe.tsx`, `components/world-map.tsx`, `components/country-paths.tsx` | `@shopify/react-native-skia`, `d3-geo` |
| `lib/world-features.ts` | the GeoJSON asset (no decoder dep) |
| `app/journal-map.tsx` | (the above, transitively) |

---

## 1. Install the shared stack (one command set, covers both features)

```bash
npx expo install @shopify/react-native-skia d3-geo
pnpm --filter @wandolo/mobile add -D @types/d3-geo @types/geojson
```

Skia needs a custom dev client (not Expo Go):

```bash
npx expo prebuild --clean   # if using prebuild
npx expo run:ios            # or run:android
```

## 2. G-02 asset — world admin-0 GeoJSON (the only data dependency)

The renderer is asset-agnostic; it just needs each country feature to carry an
**ISO-3166-1 alpha-2** `code` in `properties` (so it lines up with `country.code`
from the journal API).

1. Grab Natural Earth admin-0 1:110m from the canonical, actively-maintained
   source: **`https://github.com/nvkelso/natural-earth-vector`**
   (`geojson/ne_110m_admin_0_countries.geojson`). It already carries `ISO_A2`.
2. One-off prep (e.g. with `mapshaper` or a tiny node script):
   - rename `ISO_A2` → `code` in each feature's `properties`;
   - drop everything else from `properties` (keep the file small);
   - fix the ~6 disputed/unrecognized rows where `ISO_A2` is `-99` (Kosovo `XK`,
     N. Cyprus, Somaliland, …) — set a code or drop the feature.
   ```bash
   mapshaper ne_110m_admin_0_countries.geojson \
     -rename-fields code=ISO_A2 -filter-fields code \
     -o format=geojson apps/mobile/assets/geo/countries.json
   ```
3. Save the result at **`apps/mobile/assets/geo/countries.json`** (a GeoJSON
   `FeatureCollection`; `.json` so `resolveJsonModule` can import it).

`lib/world-features.ts` is the single loader — it `require`s the GeoJSON directly
(no decoder), memoized + shared by both screens. Until the asset exists at that
path the app won't bundle — that's expected.

## 3. Globe screen (#113)

`components/globe.tsx` is ready. Mount it with the shared features:

```tsx
import { loadWorldFeatures } from '@/lib/world-features';
const features = loadWorldFeatures();
<Globe size={300} features={features} highlighted={visitedCodes} onSelectCountry={…} />
```

Drag rotates (orthographic), tap hit-tests via `countryAtPoint`. The existing
animated `GlobeStub` stays the zero-dep onboarding fallback.

## 4. Journal map (#119)

Already wired: **Journal tab → Map button → `/journal-map`**. The screen calls
`loadWorldFeatures()`, fills visited `country.code`s with `brand.primary`, and
taps route to `/country/[code]`. Nothing else to do once steps 1–2 are done.

---

## ADR

Globe + map approach (Skia + d3-geo, OTA-able, device-gated, token-free) is
**ADR-0004 (Proposed)**. Accept it once device perf is validated with the real
TopoJSON asset. (Mapbox was the earlier #119 plan; dropped in favour of reusing
this stack — one dependency set, no tokens.)
