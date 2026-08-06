import { ScrollView, View, Text, TouchableOpacity, StyleSheet, Dimensions } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { HugeiconsIcon } from "@hugeicons/react-native";
import type { IconSvgElement } from "@hugeicons/react-native";
import {
  ArrowDown01Icon,
  ArrowUp01Icon,
  UserAdd01Icon,
  ArrowReloadHorizontalIcon,
  Notification01Icon,
} from "@hugeicons/core-free-icons";
import { useQuery } from "@tanstack/react-query";
import { FloatHeroCard } from "../../../../src/features/cashops/FloatHeroCard";
import { SyncStatus } from "../../../../src/features/cashops/SyncStatus";
import { AgentHeader } from "../../../../src/components/AgentHeader";
import { apiFetch } from "../../../../src/api/client";
import { operationQueue } from "../../../../src/sync/queue";
import { colors, spacing, radius, shadow, typography } from "../../../../src/theme/tokens";

const { height: SCREEN_HEIGHT } = Dimensions.get("window");
const HEADER_HEIGHT = SCREEN_HEIGHT * 0.45;

interface FloatData {
  agent_id: string;
  float_minor: number;
  float_limit_minor: number;
  status: string;
}

function initials(msisdn: string) {
  return msisdn ? msisdn.slice(-2) : "AG";
}

function QuickAction({
  icon,
  label,
  onPress,
  badge,
}: {
  icon: IconSvgElement;
  label: string;
  onPress: () => void;
  badge?: number;
}) {
  return (
    <TouchableOpacity style={styles.actionBtn} onPress={onPress} accessibilityRole="button">
      <View style={styles.actionCircle}>
        <HugeiconsIcon icon={icon} size={24} color={colors.textInverse} strokeWidth={2} />
        {badge != null && badge > 0 && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{badge > 9 ? "9+" : badge}</Text>
          </View>
        )}
      </View>
      <Text style={styles.actionLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

export function AgentHomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const pendingCount = operationQueue.getPending().length;

  const { data } = useQuery({
    queryKey: ["agent-float"],
    queryFn: (): Promise<{ data: FloatData }> => apiFetch("/agent/float"),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });

  const d = data?.data;
  const floatMinor = d?.float_minor ?? 0;
  const limitMinor = d?.float_limit_minor ?? 0;
  const agentStatus = d?.status ?? "UNREGISTERED";

  const isLow = limitMinor > 0 && floatMinor / limitMinor < 0.2;

  const actions: { icon: IconSvgElement; label: string; route: string; badge?: number }[] = [
    { icon: ArrowDown01Icon,              label: "Cash In",  route: "/(tabs)/operations" },
    { icon: ArrowUp01Icon,                label: "Cash Out", route: "/(tabs)/operations" },
    { icon: UserAdd01Icon,                label: "Onboard",  route: "/(tabs)/onboard" },
    { icon: ArrowReloadHorizontalIcon,    label: "Sync",     route: "/(tabs)/sync-progress", badge: pendingCount },
  ];

  return (
    <View style={styles.root}>
      {/* Massive Gradient Background (Simulated with Solid Primary Dark) */}
      <View style={[styles.absoluteHeader, { height: HEADER_HEIGHT }]} />

      <AgentHeader title="Agent Dashboard" transparent />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: 120, paddingTop: spacing.md }]}
        showsVerticalScrollIndicator={false}
      >

        {/* Low-float warning */}
        {isLow && (
          <View style={[styles.warningBanner, shadow.sm]}>
            <Text style={styles.warningText}>Float is low — request a top-up from your branch.</Text>
          </View>
        )}

        {/* Float Hero & Quick Actions (Integrated in dark header) */}
        <View style={styles.balanceContainer}>
          <FloatHeroCard
            floatMinor={floatMinor}
            limitMinor={limitMinor}
            agentStatus={agentStatus}
            isLoading={!data}
          />
          
          <View style={styles.actionsRow}>
            {actions.map((a) => (
              <QuickAction
                key={a.label}
                icon={a.icon}
                label={a.label}
                badge={a.badge}
                onPress={() => router.push(a.route as any)}
              />
            ))}
          </View>
        </View>

        {/* Offline queue */}
        <View style={styles.listContainer}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionLabel}>OFFLINE QUEUE</Text>
          </View>
          <SyncStatus />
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

  warningBanner: {
    backgroundColor: colors.errorLight,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  warningText: { fontSize: 13, color: colors.error, fontWeight: "500" },

  balanceContainer: {
    marginBottom: spacing.xxl,
  },
  
  actionsRow: { flexDirection: "row", justifyContent: "space-between", width: "100%", gap: 12, marginTop: spacing.md },
  actionBtn: { alignItems: "center", gap: 8, flex: 1 },
  actionCircle: {
    width: 60, height: 60, borderRadius: 30,
    backgroundColor: "rgba(255,255,255,0.15)", alignItems: "center", justifyContent: "center",
  },
  actionLabel: { fontSize: 13, fontWeight: "600", color: colors.textInverse, textAlign: "center" },

  badge: {
    position: "absolute", top: -2, right: -2,
    backgroundColor: colors.error, borderRadius: 8,
    minWidth: 18, height: 18, paddingHorizontal: 4,
    alignItems: "center", justifyContent: "center",
    borderWidth: 2, borderColor: colors.primaryDark,
  },
  badgeText: { fontSize: 10, fontWeight: "800", color: "#FFF" },

  listContainer: {
    marginTop: spacing.sm,
  },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: spacing.md },
  sectionLabel: { ...typography.heading },
});
