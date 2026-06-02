// App-wide image wrapper over `expo-image`. Defaults `cachePolicy` to
// `memory-disk` so a loaded remote image is held in memory (instant re-display
// when scrolling back or revisiting a screen) AND persisted to disk (survives
// app restarts) — expo-image's own default is disk-only, which re-decodes on
// every mount. Callers can still override any prop (including cachePolicy).
//
// Use this for REMOTE images (country heroes, galleries, flags, path covers).
// Local `require()` assets don't need it.

import { Image, type ImageProps } from 'expo-image';

export function AppImage(props: ImageProps) {
  return <Image cachePolicy="memory-disk" {...props} />;
}
