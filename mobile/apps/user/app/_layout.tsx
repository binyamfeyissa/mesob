import { useEffect } from "react";
import { ActivityIndicator, View, StyleSheet } from "react-native";
import { Slot, useRouter, useSegments } from "expo-router";
import { useFonts } from "expo-font";
import { Text, TextInput } from "react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useAuthStore } from "../../../src/lib/authStore";
import { useOnboardingStore } from "../../../src/lib/onboardingStore";

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
});

// Global Font Override for React Native
interface TextWithDefaultProps extends Text {
  defaultProps?: { style?: any };
}
interface TextInputWithDefaultProps extends TextInput {
  defaultProps?: { style?: any };
}
((Text as unknown) as TextWithDefaultProps).defaultProps = ((Text as unknown) as TextWithDefaultProps).defaultProps || {};
((Text as unknown) as TextWithDefaultProps).defaultProps!.style = { fontFamily: "GlacialIndifference-Regular" };

((TextInput as unknown) as TextInputWithDefaultProps).defaultProps = ((TextInput as unknown) as TextInputWithDefaultProps).defaultProps || {};
((TextInput as unknown) as TextInputWithDefaultProps).defaultProps!.style = { fontFamily: "GlacialIndifference-Regular" };

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    "GlacialIndifference-Regular": require("../assets/fonts/GlacialIndifference-Regular.ttf"),
    "GlacialIndifference-Bold": require("../assets/fonts/GlacialIndifference-Bold.ttf"),
  });

  if (!fontsLoaded) {
    return null; // Or a splash screen
  }

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthGuard />
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

function AuthGuard() {
  const { isReady: isAuthReady, isAuthenticated, hydrate: hydrateAuth } = useAuthStore();
  const { isReady: isOnboardingReady, hasOnboarded, hydrate: hydrateOnboarding } = useOnboardingStore();
  const router = useRouter();
  const segments = useSegments();

  useEffect(() => {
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
    if (!isAuthenticated && inTabsGroup) {
      router.replace("/login");
    } else if (isAuthenticated && !inTabsGroup && segments[0] !== undefined) {
      router.replace("/(tabs)");
    }
  }, [isAuthenticated, isAuthReady, hasOnboarded, isOnboardingReady, segments]);

  if (!isAuthReady || !isOnboardingReady) {
    return (
      <View style={styles.splash}>
        <ActivityIndicator color="#1B4FDE" size="large" />
      </View>
    );
  }

  return <Slot />;
}

const styles = StyleSheet.create({
  splash: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#F5F6FA" },
});
