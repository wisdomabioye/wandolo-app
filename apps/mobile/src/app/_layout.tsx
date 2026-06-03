import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import {
  SafeAreaProvider,
  initialWindowMetrics,
} from "react-native-safe-area-context";
import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider,
} from "@react-navigation/native";
import React, { useEffect, useState } from "react";
import { useColorScheme, View } from "react-native";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import type { QueryClient } from "@tanstack/react-query";

import { AnimatedSplashOverlay } from "@/components/animated-icon";
import { AuthGate } from "@/components/auth-gate";
import { GlobalSignInPrompt } from "@/components/global-signin-prompt";
import { OnboardingGate } from "@/components/onboarding-gate";
import { ToastHost } from "@/components/toast-host";
import { configureGoogleSignIn } from "@/auth/google";
import { getEnv } from "@/config/env";
import { useFireExplorationCountTrigger } from "@/auth/signInPromptTriggers";
import { useAppFonts } from "@/fonts";
import { useAppForegroundRefresh } from "@/hooks/useAppForegroundRefresh";
import { usePushRegistration } from "@/hooks/usePushRegistration";
import { initMmkv } from "@/storage/mmkv";
import { useRecentsStore } from "@/stores/recents";
import { useUiStore } from "@/stores/ui";
import {
  createMmkvPersister,
  createNoopPersister,
  createQueryClient,
} from "@/query/client";

export default function RootLayout() {
  // Adaptive theme — Unistyles is configured with `adaptiveThemes: true` in
  // `apps/mobile/theme/index.ts`, so its theme follows the OS automatically.
  // We pass the same OS scheme into React Navigation so its chrome (headers,
  // tab bar) stays in sync. No user-override toggle.
  const colorScheme = useColorScheme();
  // MMKV must initialize (and ui store must hydrate from it) before any
  // QueryClient persistence can read from storage. Hold a render guard.
  const [client, setClient] = useState<QueryClient | null>(null);
  const [fontsLoaded] = useAppFonts();

  useEffect(() => {
    // Configure Google Sign-In once at startup so the native apiClient exists
    // before any "Continue with Google" tap. Without this, signIn() throws
    // "apiClient is null - call configure() first". Synchronous + safe to call
    // with undefined client ids (auth then degrades rather than crashing).
    const env = getEnv();
    configureGoogleSignIn(
      env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
      env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
    );

    let cancelled = false;
    (async () => {
      await initMmkv();
      if (cancelled) return;
      useUiStore.getState().hydrate();
      useRecentsStore.getState().hydrate();
      setClient(createQueryClient());
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!client || !fontsLoaded) {
    // Splash overlay handles the visual; render nothing until storage +
    // fonts are ready.
    return <View />;
  }

  return (
    // GestureHandlerRootView must wrap the whole app so any `GestureDetector`
    // (e.g. the journal map / globe) registers — react-navigation doesn't mount
    // one for us. Outermost element, flex:1 so it fills the screen.
    <GestureHandlerRootView style={{ flex: 1 }}>
      {/* SafeAreaProvider is required for every `SafeAreaView`/`useSafeAreaInsets`
        in the app to return real insets — without it they fall back to 0 and,
        because the app is edge-to-edge, content slides under the transparent
        status bar. `initialWindowMetrics` seeds insets on first frame (no flash). */}
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <PersistQueryClientProvider
          client={client}
          // Dev: no persistence, so a content re-seed shows on the next reload
          // instead of being masked by a restored stale cache. Prod: MMKV-backed
          // for offline + instant cold-start.
          persistOptions={{
            persister: __DEV__ ? createNoopPersister() : createMmkvPersister(),
          }}
        >
          <ThemeProvider
            value={colorScheme === "dark" ? DarkTheme : DefaultTheme}
          >
            {/* Theme-aware system status-bar icons (edge-to-edge is on). Screens
              with a full-bleed hero override this to `light` while focused. */}
            <StatusBar style="auto" />
            <AnimatedSplashOverlay />
            <AuthGate>
              <ForegroundRefresh />
              <PushRegistration />
              <AmbientSignInPromptTriggers />
              <OnboardingGate>
                {/* Root Stack — headerless by default; F-09/F-07 sub-routes opt in
                  via per-screen `Stack.Screen` options. Tabs + onboarding stay
                  chrome-free; modals push on top. */}
                <Stack screenOptions={{ headerShown: false }} />
              </OnboardingGate>
              {/* Global sign-in prompt — see `stores/signInPrompt.ts`. Mounted
                once here so any screen can drive it without per-screen state. */}
              <GlobalSignInPrompt />
              <ToastHost />
            </AuthGate>
          </ThemeProvider>
        </PersistQueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/** Sub-component so it sits under the QueryClientProvider context. */
function ForegroundRefresh() {
  useAppForegroundRefresh();
  return null;
}

/** Registers the device for push once signed in (Phase T). */
function PushRegistration() {
  usePushRegistration();
  return null;
}

/** Ambient sign-in prompt subscribers — watch auth-store signals (e.g.
 *  countriesExploredCount) and queue prompts via the global modal. Per-
 *  event triggers (level-up / streak) fire from their mutation hooks. */
function AmbientSignInPromptTriggers() {
  useFireExplorationCountTrigger();
  return null;
}
