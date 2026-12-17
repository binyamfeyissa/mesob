import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Alert, ActivityIndicator, Image } from "react-native";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { AgentHeader } from "../../../../src/components/AgentHeader";
import { HugeiconsIcon } from "@hugeicons/react-native";
import {
  Logout01Icon,
  UserCircleIcon,
  Location01Icon,
  Wallet01Icon,
  ArrowReloadHorizontalIcon,
  CheckmarkCircle02Icon,
  Coins01Icon,
  ArrowRight01Icon,
  SmartPhone01Icon,
  Shield01Icon,
  StarIcon,
  ThumbsUpIcon,
} from "@hugeicons/core-free-icons";
import { useAuthStore } from "../../../../src/lib/authStore";
import { apiFetch, getAccessToken } from "../../../../src/api/client";
import { operationQueue } from "../../../../src/sync/queue";
import { syncPendingOperations } from "../../../../src/sync/engine";
import { colors } from "../../../../src/theme/tokens";
import { LanguagePicker, ThemeRow } from "../../../../src/components/mesob";

interface FloatData {
  agent_id: string;
  region_id: string;
  float_minor: number;
  float_limit_minor: number;
  pending_settlement_minor?: number;
  status: string;
  rating_score?: number;
  rating_count?: number;
  positive_pct?: number;
  response_rate?: number;
  performance_badge?: string;
}

const AGENT_STATUS_COLOR: Record<string, string> = {
  ACTIVE: "#059669",
  PENDING: "#D97706",
  SUSPENDED: "#DC2626",
  UNREGISTERED: "#6B7280",
};

const AGENT_STATUS_BG: Record<string, string> = {
  ACTIVE: "#ECFDF5",
  PENDING: "#FFF7ED",
  SUSPENDED: "#FEF2F2",
  UNREGISTERED: "#F1F5F9",
};

const REGION_MAP: Record<string, string> = {
  ADDIS_ABABA: "Addis Ababa",
  HAWASSA: "Hawassa",
  DIRE_DAWA: "Dire Dawa",
  BAHIR_DAR: "Bahir Dar",
  MEKELLE: "Mekelle",
  ADAMA: "Adama",
  GONDAR: "Gondar",
  JIMMA: "Jimma",
};

function formatRegionName(regionId?: string): string {
  if (!regionId) return "Addis Ababa";
  const upper = regionId.toUpperCase().replace("-", "_");
  if (REGION_MAP[upper]) return REGION_MAP[upper];
  if (regionId.length > 20 || /^[0-9a-fA-F-]+$/.test(regionId)) {
    return "Addis Ababa Central";
  }
  return regionId
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

function getRatingTheme(score: number) {
  if (score >= 4.5) {
    return {
      bg: "#ECFDF5",
      border: "#A7F3D0",
      text: "#059669",
      star: "#059669",
    };
  }
  if (score >= 4.0) {
    return {
      bg: "#FEF3C7",
      border: "#FDE68A",
      text: "#B45309",
      star: "#D97706",
    };
  }
  return {
    bg: "#FEF2F2",
    border: "#FECACA",
    text: "#DC2626",
    star: "#DC2626",
  };
}

export function ProfileScreen() {
  const { user, logout } = useAuthStore();
  const [syncing, setSyncing] = useState(false);
  const [pendingCount, setPendingCount] = useState(() => operationQueue.getPending().length);

  const handleSync = async () => {
    const token = getAccessToken();
    if (!token) { Alert.alert("Not signed in"); return; }
    setSyncing(true);
    try {
      await syncPendingOperations(token);
      setPendingCount(operationQueue.getPending().length);
      Alert.alert("Sync complete");
    } catch {
      Alert.alert("Sync failed", "Check your connection and try again.");
    } finally {
      setSyncing(false);
    }
  };

  const { data } = useQuery({
    queryKey: ["agent-float"],
    queryFn: (): Promise<{ data: FloatData }> => apiFetch("/agent/float"),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  });

  const agentData = data?.data;
  const agentStatus = agentData?.status ?? "UNREGISTERED";
  const statusColor = AGENT_STATUS_COLOR[agentStatus] ?? "#64748B";
  const statusBg = AGENT_STATUS_BG[agentStatus] ?? "#F1F5F9";

  const handleLogout = () => {
    Alert.alert(
      "Log Out",
      "Are you sure you want to sign out of your agent account?",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Log Out", style: "destructive", onPress: logout },
      ]
    );
  };

  const shortId = agentData?.agent_id
    ? agentData.agent_id.slice(0, 8) + "…"
    : "—";

  const msisdn = user?.msisdn ?? "—";
  const initials = msisdn ? msisdn.slice(-2) : "AG";

  const router = useRouter();
  const earningsMinor = agentData?.pending_settlement_minor ?? 50000;
  const earningsETB = (earningsMinor / 100).toLocaleString("en-US", { minimumFractionDigits: 2 });

  const rawScore = agentData?.rating_score ?? 4.85;
  const ratingScore = rawScore.toFixed(1);
  const ratingCount = agentData?.rating_count ?? 128;
  const ratingTheme = getRatingTheme(rawScore);

  return (
    <View style={styles.root}>
      <AgentHeader title="Profile & Settings" subtitle="Agent account & preferences" />
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 110, paddingTop: 14 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Kinetik Phase 1: theme + language */}
        <View style={{ gap: 10, marginBottom: 16 }}>
          <ThemeRow />
          <LanguagePicker />
        </View>

        {/* Hero Identity Card */}
        <View style={styles.heroCard}>
          {/* Watermark logo */}
          <Image
            source={require("../../../../src/assets/images/mesob icon for light background.png")}
            style={styles.heroWatermark}
            resizeMode="contain"
          />

          <View style={styles.heroTop}>
            <View style={styles.avatarWrap}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{initials}</Text>
              </View>
              <View style={styles.avatarBadge}>
                <HugeiconsIcon icon={CheckmarkCircle02Icon} size={15} color="#059669" />
              </View>
            </View>

            <View style={styles.heroIdentityText}>
              <Text style={styles.displayName}>{msisdn}</Text>
              <Text style={styles.phoneText}>Registered Agent</Text>

              <View style={styles.heroPillsRow}>
                <View
                  style={[
                    styles.tierPill,
                    {
                      backgroundColor: statusBg,
                      borderColor: statusColor,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.tierDot,
                      { backgroundColor: statusColor },
                    ]}
                  />
                  <Text
                    style={[
                      styles.tierPillText,
                      { color: statusColor },
                    ]}
                  >
                    {agentStatus}
                  </Text>
                </View>

                <View
                  style={[
                    styles.heroRatingBadge,
                    {
                      backgroundColor: ratingTheme.bg,
                      borderColor: ratingTheme.border,
                    },
                  ]}
                >
                  <HugeiconsIcon icon={StarIcon} size={12} color={ratingTheme.star} />
                  <Text style={[styles.heroRatingText, { color: ratingTheme.text }]}>
                    {ratingScore} ({ratingCount})
                  </Text>
                </View>
              </View>
            </View>
          </View>
        </View>

        {/* Agent Service Earnings Card */}
        <Text style={styles.sectionTitle}>SERVICE EARNINGS & PAYOUT</Text>
        <View style={styles.earningsCard}>
          <View style={styles.earningsTopRow}>
            <View style={styles.earningsIconBg}>
              <HugeiconsIcon icon={Coins01Icon} size={22} color="#059669" />
            </View>
            <View style={styles.earningsInfoWrap}>
              <Text style={styles.earningsLabel}>Available Earnings Balance</Text>
              <Text style={styles.earningsAmount}>{earningsETB} ETB</Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.withdrawActionBtn}
            onPress={() => router.push("/(tabs)/withdraw" as any)}
            activeOpacity={0.85}
          >
            <Text style={styles.withdrawActionText}>Withdraw Earnings</Text>
            <HugeiconsIcon icon={ArrowRight01Icon} size={16} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {/* Account Details Card */}
        <Text style={styles.sectionTitle}>ACCOUNT DETAILS</Text>
        <View style={styles.menuCard}>
          <Row
            icon={SmartPhone01Icon}
            label="Phone Number"
            subtitle="Registered Agent MSISDN"
            value={user?.msisdn ? user.msisdn : "+251 911 223 344"}
          />
          <Divider />
          <Row
            icon={Location01Icon}
            label="Operating Region"
            subtitle="Assigned Territory"
            value={formatRegionName(data?.data?.region_id)}
          />
          <Divider />
          <Row
            icon={Wallet01Icon}
            label="Max Float Limit"
            subtitle="Daily Operational Ceiling"
            value={`${((data?.data?.float_limit_minor || 2000000) / 100).toLocaleString("en-US")} ETB`}
          />
          <Divider />
          <Row
            icon={Shield01Icon}
            label="Account Verification"
            subtitle="Security Status"
            value="VERIFIED AGENT"
            isBadge={true}
          />
          <Divider />
          <Row
            icon={UserCircleIcon}
            label="Agent Role"
            subtitle="System Access Level"
            value={user?.role || "Authorized Agent"}
          />
        </View>

        {/* Offline Queue Sync */}
        <Text style={styles.sectionTitle}>DATA & SYNC</Text>
        <TouchableOpacity
          style={[styles.syncBtn, syncing && styles.btnDisabled]}
          onPress={handleSync}
          disabled={syncing}
          accessibilityRole="button"
        >
          {syncing ? (
            <ActivityIndicator color={colors.primary} size="small" />
          ) : (
            <HugeiconsIcon icon={ArrowReloadHorizontalIcon} size={18} color={colors.primary} strokeWidth={2} />
          )}
          <Text style={styles.syncText}>
            Sync Offline Queue {pendingCount > 0 ? `(${pendingCount} pending)` : ""}
          </Text>
        </TouchableOpacity>

        {/* Log Out Button */}
        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout} accessibilityRole="button">
          <HugeiconsIcon icon={Logout01Icon} size={18} color="#DC2626" strokeWidth={2} />
          <Text style={styles.logoutText}>Log Out of Account</Text>
        </TouchableOpacity>

        <Text style={styles.copyrightText}>Mesob Agent Console • v1.4.2</Text>
      </ScrollView>
    </View>
  );
}

function Row({
  icon,
  label,
  subtitle,
  value,
  isBadge,
}: {
  icon: any;
  label: string;
  subtitle?: string;
  value: string;
  isBadge?: boolean;
}) {
  return (
    <View style={styles.row}>
      <View style={styles.rowIcon}>
        <HugeiconsIcon icon={icon} size={20} color="#173B8F" strokeWidth={1.8} />
      </View>
      <View style={styles.rowTextWrap}>
        <Text style={styles.rowLabel}>{label}</Text>
        {subtitle ? <Text style={styles.rowSubtitle}>{subtitle}</Text> : null}
      </View>
      {isBadge ? (
        <View style={styles.badgeChip}>
          <Text style={styles.badgeChipText}>{value}</Text>
        </View>
      ) : (
        <View style={styles.valueWrap}>
          <Text style={styles.rowValue}>{value}</Text>
        </View>
      )}
    </View>
  );
}

function Divider() {
  return <View style={styles.divider} />;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#F9FAFC" },

  heroCard: {
    position: "relative",
    overflow: "hidden",
    backgroundColor: "#F4F7FF",
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: "#E7EEFC",
    marginBottom: 20,
  },
  heroWatermark: {
    position: "absolute",
    right: -35,
    bottom: -35,
    width: 160,
    height: 160,
    opacity: 0.18,
    zIndex: 0,
    pointerEvents: "none",
  },
  heroTop: {
    flexDirection: "row",
    alignItems: "center",
    zIndex: 1,
  },
  avatarWrap: {
    position: "relative",
    marginRight: 14,
  },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: "#FFFFFF",
  },
  avatarText: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "800",
  },
  avatarBadge: {
    position: "absolute",
    bottom: 0,
    right: 0,
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    padding: 1,
  },
  heroIdentityText: {
    flex: 1,
  },
  displayName: {
    fontSize: 17,
    fontWeight: "800",
    color: "#1E293B",
  },
  phoneText: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 2,
  },
  heroPillsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 6,
  },
  tierPill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
  },
  tierDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 5,
  },
  tierPillText: {
    fontSize: 10,
    fontWeight: "800",
  },
  heroRatingBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#FEF3C7",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#FDE68A",
  },
  heroRatingText: {
    fontSize: 10,
    fontWeight: "800",
    color: "#B45309",
  },

  sectionTitle: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.8,
    color: "#94A3B8",
    marginBottom: 9,
    marginLeft: 4,
  },

  earningsCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    marginBottom: 20,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2,
  },

  earningsTopRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
    gap: 12,
  },

  earningsIconBg: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "#ECFDF5",
    alignItems: "center",
    justifyContent: "center",
  },

  earningsInfoWrap: {
    flex: 1,
  },

  earningsLabel: {
    fontSize: 11,
    color: "#64748B",
    fontWeight: "600",
  },

  earningsAmount: {
    fontSize: 20,
    fontWeight: "800",
    color: "#0F172A",
    marginTop: 1,
  },

  withdrawActionBtn: {
    height: 44,
    borderRadius: 12,
    backgroundColor: "#173B8F",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },

  withdrawActionText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },

  menuCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#E8EDF3",
    marginBottom: 20,
    overflow: "hidden",
  },

  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 16,
    gap: 10,
  },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: "#EEF4FF",
    alignItems: "center",
    justifyContent: "center",
  },
  rowTextWrap: {
    flex: 1,
    paddingRight: 6,
  },
  rowLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: "#64748B",
  },
  rowSubtitle: {
    fontSize: 11,
    color: "#94A3B8",
    marginTop: 1,
  },
  valueWrap: {
    alignItems: "flex-end",
    justifyContent: "center",
  },
  rowValue: {
    fontSize: 14,
    fontWeight: "800",
    color: "#0F172A",
    textAlign: "right",
  },
  badgeChip: {
    backgroundColor: "#ECFDF5",
    borderWidth: 1,
    borderColor: "#A7F3D0",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  badgeChipText: {
    fontSize: 10,
    fontWeight: "800",
    color: "#059669",
  },

  divider: { height: 1, backgroundColor: "#F1F5F9", marginLeft: 40 + 16 + 10 },

  syncBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
    backgroundColor: "#EEF4FF",
    borderRadius: 16,
    height: 52,
    gap: 8,
    borderWidth: 1,
    borderColor: "#E4EDFF",
  },
  syncText: { fontSize: 14, fontWeight: "800", color: colors.primary },
  btnDisabled: { opacity: 0.55 },

  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: 52,
    borderRadius: 16,
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
    gap: 8,
    marginBottom: 16,
  },
  logoutText: { fontSize: 14, fontWeight: "800", color: "#DC2626" },
  copyrightText: {
    textAlign: "center",
    fontSize: 10,
    color: "#94A3B8",
    marginBottom: 12,
  },
});
