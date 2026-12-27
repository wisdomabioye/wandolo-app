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
import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";

import { AnimatedSplashOverlay } from "@/components/animated-icon";
import { OnboardingGate } from "@/components/onboarding-gate";
import { ToastHost } from "@/components/toast-host";
import { useAppFonts } from "@/fonts";
import { initMmkv } from "@/storage/mmkv";
import { useRecentsStore } from "@/stores/recents";
import { useUiStore } from "@/stores/ui";
import { useLocalDataSync } from "@/hooks/useLocalDataSync";
import { useProgressStore } from "@/progress/store";
import { createQueryClient } from "@/query/client";
import { initCrashReporting } from "@/observability/sentry";

initCrashReporting();

export default function RootLayout() {
  // Adaptive theme — Unistyles is configured with `adaptiveThemes: true` in
  // `apps/mobile/theme/index.ts`, so its theme follows the OS automatically.
  // We pass the same OS scheme into React Navigation so its chrome (headers,
  // tab bar) stays in sync. No user-override toggle.
  const colorScheme = useColorScheme();
  // MMKV must initialize (and ui store must hydrate from it) before any
  // screen can read from storage. Hold a render guard.
  const [client, setClient] = useState<QueryClient | null>(null);
  const [fontsLoaded] = useAppFonts();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await initMmkv();
      if (cancelled) return;
      useUiStore.getState().hydrate();
      useProgressStore.getState().hydrate();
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
        <QueryClientProvider client={client}>
          <ThemeProvider
            value={colorScheme === "dark" ? DarkTheme : DefaultTheme}
          >
            {/* Theme-aware system status-bar icons (edge-to-edge is on). Screens
              with a full-bleed hero override this to `light` while focused. */}
            <StatusBar style="auto" />
            <AnimatedSplashOverlay />
            <LocalDataSync />
            <OnboardingGate>
              {/* Root Stack — headerless by default; F-09/F-07 sub-routes opt in
                via per-screen `Stack.Screen` options. Tabs + onboarding stay
                chrome-free; modals push on top. */}
              <Stack screenOptions={{ headerShown: false }} />
            </OnboardingGate>
            <ToastHost />
          </ThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/** Sub-component so it sits under the QueryClientProvider context. */
function LocalDataSync() {
  useLocalDataSync();
  return null;
}
