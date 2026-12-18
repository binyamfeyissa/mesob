import { useEffect } from "react";
import { View, StyleSheet } from "react-native";
import { Slot, useRouter, useSegments, useRootNavigationState } from "expo-router";
import { useFonts } from "expo-font";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useAuthStore } from "../../../src/lib/authStore";
import { useOnboardingStore } from "../../../src/lib/onboardingStore";
import { useNotificationWebSocket } from "../../../src/api/notification";

import { queryClient } from "../../../src/api/queryClient";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { MesobThemeProvider, useThemeStore } from "../../../src/theme/mesob";
import { useLanguageStore } from "../../../src/i18n";
import { ToastProvider, useToast } from "../../../src/components/mesob";
import { DotLoader } from "../../../src/components/kinetik/dot-loader";
import { translate, useLanguageStore as useLangStore } from "../../../src/i18n";
import { useKinetikTheme } from "../../../src/lib/kinetik/tokens/theme";
import { applyDefaultFont, mesobFontMap } from "../../../src/theme/fonts";


export default function RootLayout() {
  // Geist everywhere (Kinetik's face); Noto Sans Ethiopic takes over as
  // the default family for Amharic/Tigrinya. See src/theme/fonts.ts.
  const [fontsLoaded] = useFonts(mesobFontMap);
  const lang = useLanguageStore((s) => s.lang);
  useEffect(() => { applyDefaultFont(lang); }, [lang]);

  if (!fontsLoaded) {
    return null; // Or a splash screen
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <MesobThemeProvider variant="user">
        <SafeAreaProvider>
          <QueryClientProvider client={queryClient}>
            <ToastProvider>
              <AuthGuard />
            </ToastProvider>
          </QueryClientProvider>
        </SafeAreaProvider>
      </MesobThemeProvider>
    </GestureHandlerRootView>
  );
}

function AuthGuard() {
  const { colors } = useKinetikTheme();
  const toast = useToast();
  useEffect(() => { useThemeStore.getState().hydrate(); useLanguageStore.getState().hydrate(); }, []);
  const { isReady: isAuthReady, isAuthenticated, hydrate: hydrateAuth, user, logout } = useAuthStore();
  const { isReady: isOnboardingReady, hasOnboarded, hydrate: hydrateOnboarding } = useOnboardingStore();
  const router = useRouter();
  const segments = useSegments();
  const rootNavigationState = useRootNavigationState();

  useNotificationWebSocket();

  useEffect(() => {
    if (!rootNavigationState?.key) return;
    if (!isOnboardingReady) { hydrateOnboarding(); return; }
    if (!isAuthReady) { hydrateAuth(); return; }

    const isReady = isOnboardingReady && isAuthReady;
    if (!isReady) return;

    const inOnboardingGroup = segments[0] === "onboarding";
    
    if (!hasOnboarded) {
      if (!inOnboardingGroup) router.replace("/onboarding");
      return;
    }

    const inTabsGroup = segments[0] === "(tabs)";

    if (isAuthenticated && user?.role === "AGENT") {
      logout();
      const lang = useLangStore.getState().lang;
      toast.show({ title: translate(lang, "auth.roleMismatchTitle"), description: translate(lang, "auth.roleMismatchAgent"), tone: "danger" });
      return;
    }

    const PUBLIC = new Set(["login", "onboarding"]);
    const AUTHED_EXTRA = new Set(["help", "notifications", "statements", "transaction", "agent-chat"]);
    if (!isAuthenticated && !PUBLIC.has(segments[0] ?? "")) {
      router.replace("/login");
    } else if (isAuthenticated && !inTabsGroup && !AUTHED_EXTRA.has(segments[0] ?? "") && segments[0] !== undefined) {
      router.replace("/(tabs)");
    }
  }, [isAuthenticated, isAuthReady, hasOnboarded, isOnboardingReady, segments, rootNavigationState?.key, user, logout]);

  const isReady = isAuthReady && isOnboardingReady;

  return (
    <View style={{ flex: 1 }}>
      <Slot />
      {!isReady && (
        <View style={[StyleSheet.absoluteFill, styles.splash, { backgroundColor: colors.background }]}>
          <DotLoader />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  splash: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#F5F8FD" },
});
