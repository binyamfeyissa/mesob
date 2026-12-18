import { useEffect } from "react";
import { View, StyleSheet } from "react-native";
import { Slot, useRouter, useSegments, useRootNavigationState } from "expo-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useAuthStore } from "../../../src/lib/authStore";
import { operationQueue } from "../../../src/sync/queue";
import { useNotificationWebSocket } from "../../../src/api/notification";

import { queryClient } from "../../../src/api/queryClient";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { MesobThemeProvider, useThemeStore } from "../../../src/theme/mesob";
import { useLanguageStore } from "../../../src/i18n";
import { ToastProvider, useToast } from "../../../src/components/mesob";
import { DotLoader } from "../../../src/components/kinetik/dot-loader";
import { translate, useLanguageStore as useLangStore } from "../../../src/i18n";
import { useKinetikTheme } from "../../../src/lib/kinetik/tokens/theme";
import { useFonts } from "expo-font";
import { applyDefaultFont, mesobFontMap } from "../../../src/theme/fonts";

export default function RootLayout() {
  // Same Geist + Ethiopic fallback as the user app (src/theme/fonts.ts).
  const [fontsLoaded] = useFonts(mesobFontMap);
  const lang = useLanguageStore((s) => s.lang);
  useEffect(() => { applyDefaultFont(lang); }, [lang]);
  useEffect(() => {
    operationQueue.hydrate();
    useThemeStore.getState().hydrate();
    useLanguageStore.getState().hydrate();
  }, []);

  if (!fontsLoaded) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <MesobThemeProvider variant="agent">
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
  const { isReady, isAuthenticated, hydrate, user, logout } = useAuthStore();
  const router = useRouter();
  const segments = useSegments();
  const rootNavigationState = useRootNavigationState();

  useNotificationWebSocket();

  useEffect(() => {
    if (!rootNavigationState?.key) return;
    if (!isReady) { hydrate(); return; }

    if (isAuthenticated && user && user.role !== "AGENT") {
      logout();
      const lang = useLangStore.getState().lang;
      toast.show({ title: translate(lang, "auth.roleMismatchTitle"), description: translate(lang, "auth.roleMismatchUser"), tone: "danger" });
      return;
    }

    const inTabsGroup = segments[0] === "(tabs)";
    if (!isAuthenticated && segments[0] !== "login") {
      router.replace("/login");
    } else if (isAuthenticated && !inTabsGroup && segments[0] !== "notifications") {
      router.replace("/(tabs)/home");
    }
  }, [isAuthenticated, isReady, segments, rootNavigationState?.key, user, logout]);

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
  splash: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#F9FAFC" },
});
