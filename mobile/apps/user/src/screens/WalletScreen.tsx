import { ScrollView, View, Text, TouchableOpacity, StyleSheet, Alert, Dimensions } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { HugeiconsIcon } from "@hugeicons/react-native";
import type { IconSvgElement } from "@hugeicons/react-native";
import {
  Notification01Icon,
} from "@hugeicons/core-free-icons";
import { BalanceCard } from "../../../../src/features/wallet/BalanceCard";
import { TransactionList } from "../../../../src/features/wallet/TransactionList";
import { useAuthStore } from "../../../../src/lib/authStore";
import { colors, spacing, radius, shadow, typography } from "../../../../src/theme/tokens";
import { TAB_BAR_TOTAL_HEIGHT } from "../navigation/AppNavigator";
import { useNav, SubScreen } from "../navigation/NavContext";

const { height: SCREEN_HEIGHT } = Dimensions.get("window");
const HEADER_HEIGHT = SCREEN_HEIGHT * 0.45;

function initials(msisdn: string) {
  return msisdn ? msisdn.slice(-2) : "ME";
}

export function WalletScreen() {
  const { user } = useAuthStore();
  const { push } = useNav();
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.root}>
      {/* Massive Gradient Background (Simulated with Solid Primary Dark) */}
      <View style={[styles.absoluteHeader, { height: HEADER_HEIGHT }]} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: TAB_BAR_TOTAL_HEIGHT + 16, paddingTop: insets.top + spacing.md }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Bar */}
        <View style={styles.topBar}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarText}>{initials(user?.msisdn ?? "")}</Text>
          </View>
          <View style={styles.topBarActions}>
            <TouchableOpacity style={styles.iconBtn} accessibilityRole="button">
              <HugeiconsIcon icon={Notification01Icon} size={20} color={colors.textInverse} strokeWidth={1.8} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Balance & Quick Actions */}
        <View style={styles.balanceContainer}>
          <BalanceCard
            onSend={() => push("send-money")}
            onPayBills={() => push("pay-bills")}
            onAddMoney={() => push("merchant")} // Or placeholder
          />
        </View>

        {/* Recent Transactions */}
        <View style={styles.listContainer}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionLabel}>RECENT TRANSACTIONS</Text>
            <TouchableOpacity accessibilityRole="button">
              <Text style={styles.seeAll}>See all</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.card}>
            <TransactionList />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bgLight },
  absoluteHeader: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: colors.primaryDark,
    borderBottomLeftRadius: 40,
    borderBottomRightRadius: 40,
  },
  scroll: { flex: 1 },
  content: { paddingHorizontal: spacing.lg },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.xl,
  },
  avatarCircle: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: colors.surface,
    alignItems: "center", justifyContent: "center",
    ...shadow.card,
  },
  avatarText: { fontSize: 16, fontWeight: "700", color: colors.primaryDark },
  topBarActions: { flexDirection: "row", gap: spacing.sm },
  iconBtn: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.15)", alignItems: "center", justifyContent: "center",
  },
  balanceContainer: {
    marginBottom: spacing.xxl,
  },
  listContainer: {
    marginTop: spacing.sm,
  },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: spacing.md },
  sectionLabel: { ...typography.heading },
  seeAll: { ...typography.bodyBold, color: colors.primary },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, overflow: "hidden", ...shadow.sm },
});
