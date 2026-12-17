import { View, StyleSheet } from "react-native";
import { Tabs } from "expo-router";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react-native";
import { Home01Icon, MoneyExchange01Icon, UserGroupIcon, UserCircleIcon } from "@hugeicons/core-free-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LiquidTabs } from "../../../../src/components/kinetik/liquid-tabs";
import { useKinetikTheme } from "../../../../src/lib/kinetik/tokens/theme";
import { useT, type TranslationKey } from "../../../../src/i18n";

const TABS: { name: string; labelKey: TranslationKey; icon: IconSvgElement }[] = [
  { name: "home", labelKey: "tab.home", icon: Home01Icon },
  { name: "operations", labelKey: "tab.operations", icon: MoneyExchange01Icon },
  { name: "community", labelKey: "tab.community", icon: UserGroupIcon },
  { name: "me", labelKey: "tab.me", icon: UserCircleIcon },
];
const HIDDEN = new Set(["sync-progress"]);

function TabBar({ state, navigation }: any) {
  const insets = useSafeAreaInsets();
  const { colors } = useKinetikTheme();
  const t = useT();
  const visible = TABS.filter((tab) => state.routes.some((r: any) => r.name === tab.name));
  const activeRoute = state.routes[state.index]?.name;
  if (HIDDEN.has(activeRoute)) return null;
  const value = visible.some((tab) => tab.name === activeRoute) ? activeRoute : visible[0]?.name;
  return (
    <View style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 12) }]} pointerEvents="box-none">
      <LiquidTabs
        accessibilityLabel="Mesob"
        value={value}
        onChange={(key) => navigation.navigate(key)}
        color={colors.ember}
        activeTextColor={colors.onEmber}
        style={[styles.bar, { backgroundColor: colors.surface, borderColor: colors.border }]}
        tabs={visible.map((tab) => ({
          key: tab.name,
          label: t(tab.labelKey),
          icon: (color: string, selected: boolean) => (
            <HugeiconsIcon icon={tab.icon} size={22} color={color} strokeWidth={selected ? 2.1 : 1.6} />
          ),
        }))}
      />
    </View>
  );
}

export default function TabLayout() {
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="home" />
      <Tabs.Screen name="operations" />
      <Tabs.Screen name="community" />
      <Tabs.Screen name="me" />
      <Tabs.Screen name="sync-progress" options={{ href: null }} />
      <Tabs.Screen name="float" options={{ href: null }} />
      <Tabs.Screen name="onboard" options={{ href: null }} />
      <Tabs.Screen name="withdraw" options={{ href: null }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", left: 16, right: 16, bottom: 0 },
  bar: {
    borderWidth: 1, borderRadius: 999,
    shadowColor: "#000000", shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.14, shadowRadius: 24, elevation: 10,
  },
});
