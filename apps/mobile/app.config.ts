// Expo config — generates the runtime equivalent of app.json. Per D-06.
//
// IMPORTANT: brand values below MUST stay in sync with
// `packages/config/src/brand.ts`. Expo's config loader can't resolve
// workspace TypeScript imports (it only transpiles app.config.ts itself),
// so we duplicate the values here. When you change BRAND, also change
// this file. Single source of truth in `brand.ts` documents the intent.
//
// Reference: https://docs.expo.dev/versions/v55.0.0/config/app/

import type { ExpoConfig, ConfigContext } from 'expo/config';
import { version } from './package.json';

// Synced from packages/config/src/brand.ts — DO NOT edit independently.
const BRAND_LOCAL = {
  appName: 'Wandolo',
  appId: 'app.wandolo.mobile',
  deepLinkScheme: 'wandolo',
} as const;

// Saffron & Slate palette — Persimmon is the brand-primary used for splash bg.
const SPLASH_BACKGROUND = '#E15A1F';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: BRAND_LOCAL.appName,
  slug: 'wandolo',
  // Raised by the release workflow.
  version,
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: BRAND_LOCAL.deepLinkScheme,
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: BRAND_LOCAL.appId,
    icon: './assets/images/icon.png',
    supportsTablet: false,
  },
  android: {
    package: BRAND_LOCAL.appId,
    adaptiveIcon: {
      backgroundColor: SPLASH_BACKGROUND,
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  web: {
    output: 'static',
    favicon: './assets/images/favicon.png',
  },
  plugins: [
    'expo-router',
    [
      'expo-splash-screen',
      {
        backgroundColor: SPLASH_BACKGROUND,
        android: {
          image: './assets/images/splash-icon.png',
          imageWidth: 76,
        },
      },
    ],
    'react-native-edge-to-edge',
    'expo-secure-store',
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
  // Links this app to its EAS project. Not a secret.
  owner: 'wisdomabioye',
  extra: {
    eas: { projectId: '36a31485-a1d4-43c6-b486-de020964b43d' },
  },
});
