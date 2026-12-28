# Native map + globe setup (#119 K-03, #113 Phase G)

The journal map (#119) and the interactive globe (#113) share **one** rendering
stack — `@shopify/react-native-skia` + `d3-geo` + a bundled world GeoJSON asset.
**No Mapbox, no Google, no API tokens, no billing account, fully offline.** The
map is a flat equal-area choropleth; the globe is the orthographic version of the
exact same data + helpers.

> **Dependency note:** Skia is the actively-maintained native GPU layer (the one
> piece where that matters). `d3-geo` is pure projection math — mature/feature-complete,
> not abandoned; nothing to rot. The geometry is **GeoJSON generated from Natural
> Earth** (canonical source) by `scripts/build-geo.mjs` and vendored, so there's
> no archived `world-atlas` repo and no `topojson-client` decoder in the chain.
> We measured TopoJSON (~107KB) vs the prepped GeoJSON (~185KB) and chose GeoJSON:
> the ~70KB gap is noise next to Skia's native footprint, and it keeps the toolchain
> dependency-free (no mapshaper/topojson encoder).

These ship as **WIP scaffolding**: the geometry asset + every pure helper are
written/built (the asset is already committed), but the Skia rendering imports
native deps that can't be installed/verified in the headless sandbox. Do this
once on your machine.

> After install: `pnpm --filter @wandolo/mobile check-types && pnpm --filter @wandolo/mobile test`
> should go fully green (the `globe-geo.test.ts` collect-failure clears once `d3-geo` resolves).

---

## What's already done (no install needed)

| File | Status |
| --- | --- |
| `assets/geo/countries.json` (G-02 asset, ~83KB, 175 countries, simplified) | ✅ built + committed |
| `scripts/build-geo.mjs` (`pnpm geo:build`) | ✅ reproducible asset generator |
| `src/lib/globe-geo.ts` (+ `.test.ts`, 5 tests) | ✅ orthographic + equal-area projections, tap hit-test |
| `src/components/country-paths.tsx` | ✅ shared geoPath→Skia fills (globe + map) |
| journal tab → `/journal-map` Map button | ✅ nav wired |

## What needs install + a device

| File | Imports (uninstalled) |
| --- | --- |
| `components/atlas/*`, `components/world-map.tsx`, `components/country-paths.tsx` | `@shopify/react-native-skia`, `d3-geo` |
| `lib/world-features.ts` | the GeoJSON asset (no decoder dep) |
| `app/journal-map.tsx` | (the above, transitively) |

---

## 1. Install the shared stack (one command set, covers both features)

```bash
npx expo install @shopify/react-native-skia d3-geo
pnpm --filter @wandolo/mobile add -D @types/d3-geo @types/geojson
```

> **pnpm 10 blocks build scripts.** Skia's `postinstall` downloads its prebuilt
> native binaries; pnpm 10 skips it by default, and the native build then fails
> with *"Skia prebuilt binaries not found"*. The allowlist is committed in
> `pnpm-workspace.yaml` (`onlyBuiltDependencies: ['@shopify/react-native-skia']`),
> so a fresh `pnpm install` runs it — if you'd already installed before that
> landed, force it once: `pnpm rebuild @shopify/react-native-skia` (downloads the
> binaries), then re-run prebuild.

Skia needs a custom dev client (not Expo Go):

```bash
npx expo prebuild --clean   # if using prebuild
npx expo run:ios            # or run:android
```

> **Do NOT add `@shopify/react-native-skia` (or `d3-geo`) to `plugins` in
> `app.config.ts`.** Skia has no Expo config plugin — it's autolinked through the
> native build. Listing it there fails prebuild with
> `Unable to resolve a valid config plugin for @shopify/react-native-skia`.

## 2. G-02 asset — already built

`assets/geo/countries.json` is committed (175 countries, alpha-2 `code`,
GeoJSON `FeatureCollection`; `.json` so `resolveJsonModule` imports it).
`lib/world-features.ts` `require`s it directly — no decoder, memoized, shared by
both screens.

**To regenerate** (e.g. bump to 1:50m detail, or refresh Natural Earth):

1. Download the source (not committed; `geojson/` is gitignored):
   `https://github.com/nvkelso/natural-earth-vector` →
   `geojson/ne_110m_admin_0_countries.geojson` → save under `apps/mobile/geojson/`.
2. `pnpm --filter @wandolo/mobile geo:build` (or `node scripts/build-geo.mjs <path>`).

The script strips the 168 Natural Earth fields to `code` (alpha-2 via `ISO_A2`,
falling back to `ISO_A2_EH` for NO/FR/XK/TW), rounds coords to 3dp (~111m;
lossless at our render scale), and drops the 2 features with no ISO code
(Northern Cyprus, Somaliland).

## 3. Atlas globe

`<AtlasGlobe width height … />` in `components/atlas/atlas-globe.tsx` is the
globe: drag, pinch, tap and fly-to. Its logic is in `src/atlas/` (projection,
camera, palette, map data), built from `assets/geo/atlas.json` (Natural Earth
1:50m, made with `scripts/build-geo.mjs`; usage at the top of the script).

The land is not traced on each frame. It is drawn once into an id map
(`components/atlas/id-map.ts`), which a shader (`globe-shader.ts`) wraps onto
the globe; colours come from a small table (`atlas/lookup.ts`). The journal map
still uses `countries.json`.

## 4. Journal map (#119)

Already wired: **Journal tab → Map button → `/journal-map`**. The screen calls
`loadWorldFeatures()`, fills visited `country.code`s with `brand.primary`, and
taps route to `/country/[code]`. Nothing else to do once step 1 is done.

---

## ADR

Globe + map approach (Skia + d3-geo, OTA-able, device-gated, token-free) is
**ADR-0004 (Proposed)**. Accept it once device perf is validated on a device.
(Mapbox was the earlier #119 plan; dropped in favour of reusing this stack — one
dependency set, no tokens.)
