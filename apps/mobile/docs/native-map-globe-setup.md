# Native map + globe setup (#119 K-03, #113 Phase G)

The journal map (#119) and the interactive globe (#113) share **one** rendering
stack — `@shopify/react-native-skia` + `d3-geo` + a bundled world TopoJSON asset.
**No Mapbox, no Google, no API tokens, no billing account, fully offline.** The
map is a flat equal-area choropleth; the globe is the orthographic version of the
exact same data + helpers.

> **Dependency note:** Skia is the actively-maintained native GPU layer (the one
> piece where that matters). `d3-geo` is pure projection math — mature/feature-complete,
> not abandoned; nothing to rot. `topojson-client` is a ~3KB, active, pure-JS
> decoder over our OWN bundled data (no native code, no untrusted input). We use
> TopoJSON over raw GeoJSON because quantization + shared borders make the asset
> ~2x smaller (~100KB vs ~180KB) for the same fidelity, and it ships in every
> install + is parsed on every map open. The file is **self-generated from Natural
> Earth** (canonical source) and vendored, so there's no archived `world-atlas`
> dependency.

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
| `lib/world-features.ts` | `topojson-client` + the TopoJSON asset |
| `app/journal-map.tsx` | (the above, transitively) |

---

## 1. Install the shared stack (one command set, covers both features)

```bash
npx expo install @shopify/react-native-skia d3-geo topojson-client
pnpm --filter @wandolo/mobile add -D \
  @types/d3-geo @types/geojson @types/topojson-client @types/topojson-specification
```

Skia needs a custom dev client (not Expo Go):

```bash
npx expo prebuild --clean   # if using prebuild
npx expo run:ios            # or run:android
```

## 2. G-02 asset — world admin-0 TopoJSON (the only data dependency)

The renderer is asset-agnostic; it just needs each country to carry an
**ISO-3166-1 alpha-2** `code` (so it lines up with `country.code` from the
journal API), under a single TopoJSON object named **`countries`**.

1. Grab Natural Earth admin-0 1:110m from the canonical, actively-maintained
   source: **`https://github.com/nvkelso/natural-earth-vector`**
   (`geojson/ne_110m_admin_0_countries.geojson`). It already carries `ISO_A2`.
2. Generate the TopoJSON in one `mapshaper` pass — rename `ISO_A2` → `code`, drop
   all other fields, name the layer `countries`, and quantize:
   ```bash
   mapshaper ne_110m_admin_0_countries.geojson \
     -rename-fields code=ISO_A2 -filter-fields code \
     -rename-layers countries \
     -o format=topojson quantization=1e5 \
        apps/mobile/assets/geo/countries.json
   ```
3. Fix the ~6 disputed/unrecognized rows where `ISO_A2` is `-99` (Kosovo `XK`,
   N. Cyprus, Somaliland, …) — set a code or drop the feature (do this on the
   GeoJSON before step 2, or with an extra `-each`/`-filter`).

Result: **`apps/mobile/assets/geo/countries.json`** (~100KB TopoJSON; `.json` so
`resolveJsonModule` can import it). Commit it — it's vendored, not fetched.

`lib/world-features.ts` is the single loader (`feature()` from `topojson-client`),
memoized + shared by both screens. Until the asset exists at that path the app
won't bundle — that's expected.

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
