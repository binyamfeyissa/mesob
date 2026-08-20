import { useEffect } from "react";
import { ActivityIndicator, View, StyleSheet, Alert } from "react-native";
import { Slot, useRouter, useSegments, useRootNavigationState } from "expo-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useAuthStore } from "../../../src/lib/authStore";
import { operationQueue } from "../../../src/sync/queue";
import { useNotificationWebSocket } from "../../../src/api/notification";

import { queryClient } from "../../../src/api/queryClient";

export default function RootLayout() {
  useEffect(() => {
    operationQueue.hydrate();
  }, []);

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthGuard />
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

function AuthGuard() {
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
      Alert.alert("Role Mismatch", "Users cannot log in to the Agent App. Please use the User App.");
      return;
    }

    const inTabsGroup = segments[0] === "(tabs)";
    if (!isAuthenticated && segments[0] !== "login") {
      router.replace("/login");
    } else if (isAuthenticated && !inTabsGroup) {
      router.replace("/(tabs)/home");
    }
  }, [isAuthenticated, isReady, segments, rootNavigationState?.key, user, logout]);

  return (
    <View style={{ flex: 1 }}>
      <Slot />
      {!isReady && (
        <View style={[StyleSheet.absoluteFill, styles.splash]}>
          <ActivityIndicator color="#2563EB" size="large" />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  splash: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#F9FAFC" },
});
