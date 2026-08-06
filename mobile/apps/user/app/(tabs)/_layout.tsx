import { Platform, View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { Tabs } from "expo-router";
import { BlurView } from "expo-blur";
import { HugeiconsIcon } from "@hugeicons/react-native";
import type { IconSvgElement } from "@hugeicons/react-native";
import {
  Home01Icon,
  Cash01Icon,
  UserGroupIcon,
  UserIcon,
} from "@hugeicons/core-free-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, shadow, radius, typography } from "../../../../src/theme/tokens";

const iosVersion = Platform.OS === "ios" ? parseFloat(Platform.Version as string) : 0;
const useNativeGlass = iosVersion >= 26;

const TABS: { name: string; label: string; icon: IconSvgElement }[] = [
  { name: "index",     label: "Home",      icon: Home01Icon },
  { name: "loans",     label: "Loans",     icon: Cash01Icon },
  { name: "community", label: "Community", icon: UserGroupIcon },
  { name: "profile",   label: "Profile",   icon: UserIcon },
];

function LiquidTabBar({ state, navigation }: any) {
  const insets = useSafeAreaInsets();
  const bottom = Math.max(insets.bottom, 16) + 12;

  const inner = (
    <View style={[styles.inner, useNativeGlass && styles.innerNative]}>
      {state.routes.map((route: any, index: number) => {
        const isActive = state.index === index;
        const meta = TABS.find((t) => t.name === route.name) ?? TABS[0];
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

  const wrapperStyle = [styles.wrapper, shadow.floating, { bottom }];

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
      <Tabs.Screen name="index" />
      <Tabs.Screen name="loans" />
      <Tabs.Screen name="community" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: "absolute",
    left: 24,
    right: 24,
    height: 72,
    borderRadius: radius.pill,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.borderTranslucent,
  },
  wrapperNative: {
    backgroundColor: colors.surfaceTranslucent,
    borderColor: colors.borderTranslucent,
  },
  blur: { flex: 1, borderRadius: radius.pill, overflow: "hidden" },
  inner: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    backgroundColor: Platform.OS === "android" ? colors.surfaceTranslucent : "transparent",
  },
  innerNative: { backgroundColor: "transparent" },
  tab: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    height: "100%",
  },
  activeIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary,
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
