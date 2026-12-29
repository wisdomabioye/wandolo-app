# The globe

One globe draws every map in the app: Explore, country pages, the flag and map
round, "tap the country" questions, the journal map and onboarding. It uses
`@shopify/react-native-skia` and `d3-geo`: no map service, no token, offline.

## Where things are

| Path | Job |
| --- | --- |
| `src/atlas/` | logic: projection, camera, colours, hit testing, quiz rounds |
| `src/components/atlas/` | drawing and gestures (`AtlasGlobe`) |
| `assets/geo/atlas.json` | country shapes, Natural Earth 1:50m |
| `scripts/build-geo.mjs` | rebuilds that file (usage at the top) |

The land is not traced on each frame. It is drawn once into an id map
(`id-map.ts`), which a shader (`globe-shader.ts`) wraps onto the globe; colours
come from a small table (`atlas/lookup.ts`).

## Native build

Skia needs a development build, not Expo Go. pnpm 10 skips its `postinstall`
unless allowed, which `pnpm-workspace.yaml` does; if a build fails with "Skia
prebuilt binaries not found", run `pnpm rebuild @shopify/react-native-skia`.
Skia has no config plugin, so don't list it in `app.config.ts`.
