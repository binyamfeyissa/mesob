import { Platform, View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { Tabs } from "expo-router";
import { BlurView } from "expo-blur";
import { HugeiconsIcon } from "@hugeicons/react-native";
import type { IconSvgElement } from "@hugeicons/react-native";
import {
  Home01Icon,
  MoneyExchange01Icon,
  UserGroupIcon,
  UserCircleIcon,
} from "@hugeicons/core-free-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, shadow, radius, typography } from "../../../../src/theme/tokens";

const iosVersion = Platform.OS === "ios" ? parseFloat(Platform.Version as string) : 0;
const useNativeGlass = iosVersion >= 26;

const TABS: { name: string; label: string; icon: IconSvgElement }[] = [
  { name: "home",       label: "Home",       icon: Home01Icon },
  { name: "operations", label: "Operations", icon: MoneyExchange01Icon },
  { name: "community",  label: "Community",  icon: UserGroupIcon },
  { name: "me",         label: "Me",         icon: UserCircleIcon },
];

const HIDDEN_ROUTES = new Set(["sync-progress"]);

function LiquidTabBar({ state, navigation }: any) {
  const insets = useSafeAreaInsets();
  const bottom = Math.max(insets.bottom, 16) + 8;

  // Hide tab bar on full-screen utility screens
  if (HIDDEN_ROUTES.has(state.routes[state.index]?.name)) return null;

  const inner = (
    <View style={[styles.inner, useNativeGlass && styles.innerNative]}>
      {state.routes.map((route: any, index: number) => {
        const isActive = state.index === index;
        const meta = TABS.find((t) => t.name === route.name);
        if (!meta) return null; // Hide routes not in TABS array (e.g. sync-progress, float, onboard)
        return (
          <TouchableOpacity
            key={route.key}
            style={styles.tab}
            onPress={() => navigation.navigate(route.name)}
            accessibilityRole="tab"
            accessibilityLabel={meta.label}
            accessibilityState={{ selected: isActive }}
          >
            {isActive ? (
              <View style={styles.activeIconContainer}>
                <HugeiconsIcon icon={meta.icon} size={24} color="#FFF" strokeWidth={2.5} />
              </View>
            ) : (
              <HugeiconsIcon icon={meta.icon} size={24} color={colors.textSecondary} strokeWidth={1.5} />
            )}
            <Text style={[styles.label, isActive && styles.labelActive]}>{meta.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );

  const wrapperStyle = [styles.wrapper, { paddingBottom: Math.max(insets.bottom, 8) }];

  if (useNativeGlass) {
    return <View style={[...wrapperStyle, styles.wrapperNative]}>{inner}</View>;
  }

  return (
    <View style={wrapperStyle}>
      <BlurView
        intensity={Platform.OS === "ios" ? 80 : 100}
        tint="systemThickMaterialLight"
        style={styles.blur}
      >
        {inner}
      </BlurView>
    </View>
  );
}

export default function TabLayout() {
  return (
    <Tabs
      tabBar={(props) => <LiquidTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tabs.Screen name="home" />
      <Tabs.Screen name="operations" />
      <Tabs.Screen name="community" />
      <Tabs.Screen name="me" />
      <Tabs.Screen name="sync-progress" options={{ href: null }} />
      <Tabs.Screen name="float"   options={{ href: null }} />
      <Tabs.Screen name="onboard" options={{ href: null }} />
      <Tabs.Screen name="withdraw" options={{ href: null }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(0,0,0,0.1)",
    backgroundColor: "white",
  },
  wrapperNative: {
    backgroundColor: "rgba(242,243,247,0.9)",
  },
  blur: {},
  inner: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: Platform.OS === "android" ? "rgba(242,243,247,0.95)" : "transparent",
  },
  innerNative: { backgroundColor: "transparent" },
  tab: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  activeIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary, // Using primary blue now instead of green
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  label: { 
    ...typography.micro, 
    color: colors.textSecondary,
    display: "none" // Hide label by default, rely on strong active shape
  },
  labelActive: { color: colors.primary },
});
