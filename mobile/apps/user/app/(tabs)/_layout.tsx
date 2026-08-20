import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { Tabs } from "expo-router";
import { HugeiconsIcon } from "@hugeicons/react-native";
import type { IconSvgElement } from "@hugeicons/react-native";
import {
  Home01Icon,
  UserGroupIcon,
  Wallet01Icon,
  UserCircleIcon,
} from "@hugeicons/core-free-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors } from "../../../../src/theme/tokens";

const TABS: { name: string; label: string; icon: IconSvgElement }[] = [
  { name: "index",     label: "Home",   icon: Home01Icon },
  { name: "community", label: "Groups", icon: UserGroupIcon },
  { name: "loans",     label: "Loan",   icon: Wallet01Icon },
  { name: "profile",   label: "Profile",icon: UserCircleIcon },
];

function CustomTabBar({ state, navigation }: any) {
  const insets = useSafeAreaInsets();
  const bottomPadding = Math.max(insets.bottom, 8);

  return (
    <View style={[styles.container, { paddingBottom: bottomPadding }]}>
      <View style={styles.tabRow}>
        {state.routes.map((route: any, index: number) => {
          const isActive = state.index === index;
          const meta = TABS.find((t) => t.name === route.name);
          if (!meta) return null; // Hide routes not in TABS array (e.g. analytics)

          const activeColor = colors.primary;
          const inactiveColor = "#6B7280";
          const color = isActive ? activeColor : inactiveColor;

          return (
            <TouchableOpacity
              key={route.key}
              style={styles.tab}
              onPress={() => navigation.navigate(route.name)}
              activeOpacity={0.7}
              accessibilityRole="tab"
              accessibilityLabel={meta.label}
              accessibilityState={{ selected: isActive }}
            >
              <HugeiconsIcon
                icon={meta.icon}
                size={25}
                color={color}
                strokeWidth={isActive ? 1.9 : 1.5}
              />
              <Text style={[styles.label, { color }, isActive && styles.labelActive]}>
                {meta.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

export default function TabLayout() {
  return (
    <Tabs
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="community" />
      <Tabs.Screen name="loans" />
      <Tabs.Screen name="profile" />
      <Tabs.Screen name="analytics" options={{ href: null }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: "#FFFFFF",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: "#E5E7EB",
    paddingTop: 8,
    elevation: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
  },
  tabRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  tab: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 3,
  },
  label: {
    fontSize: 12,
    fontWeight: "500",
    marginTop: 4,
    textAlign: "center",
  },
  labelActive: {
    fontWeight: "600",
  },
});
