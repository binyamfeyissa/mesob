import { View, Text, StyleSheet } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "../../api/client";
import { colors, spacing, radius, shadow } from "../../theme/tokens";
import { FloatHeroCard } from "./FloatHeroCard";

interface FloatData {
  agent_id: string;
  region_id: string;
  float_minor: number;
  float_limit_minor: number;
  pending_settlement_minor?: number;
  status: string; // ACTIVE | PENDING | SUSPENDED | UNREGISTERED
}

interface FloatResponse {
  data: FloatData;
}

const AGENT_STATUS_COLOR: Record<string, string> = {
  ACTIVE: "#10B981",
  PENDING: "#F59E0B",
  SUSPENDED: "#EF4444",
  UNREGISTERED: "#9CA3AF",
};

export function FloatStatus() {
  const { data, isLoading } = useQuery({
    queryKey: ["agent-float"],
    queryFn: (): Promise<FloatResponse> => apiFetch("/agent/float"),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  });

  const d = data?.data;
  const floatMinor = d?.float_minor ?? 0;
  const limitMinor = d?.float_limit_minor ?? 0;
  const pendingMinor = d?.pending_settlement_minor ?? 0;
  const agentStatus = d?.status ?? "UNREGISTERED";

  const pct = limitMinor > 0 ? Math.min(Math.round((floatMinor / limitMinor) * 100), 100) : 0;
  const isLow = limitMinor > 0 && pct < 20;

  const floatETB = (floatMinor / 100).toLocaleString("en-ET", { minimumFractionDigits: 2 });
  const limitETB = limitMinor > 0 ? (limitMinor / 100).toLocaleString("en-ET") : "—";
  const pendingETB = (pendingMinor / 100).toLocaleString("en-ET", { minimumFractionDigits: 2 });

  const statusColor = AGENT_STATUS_COLOR[agentStatus] ?? colors.textTertiary;

  return (
    <View style={styles.wrapper}>
      {/* Hero Card */}
      <FloatHeroCard
        floatMinor={floatMinor}
        limitMinor={limitMinor}
        agentStatus={agentStatus}
        isLoading={isLoading}
      />

      {/* Low-float warning */}
      {isLow && (
        <View style={styles.warningCard}>
          <Text style={styles.warningText}>Float is low — request a top-up from your branch.</Text>
        </View>
      )}

      {/* Pending Settlement info */}
      {pendingMinor > 0 && (
        <View style={styles.pendingCard}>
          <Text style={styles.pendingText}>Pending Settlement: {pendingETB} ETB</Text>
        </View>
      )}

      {/* Info Card */}
      <View style={styles.infoCard}>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Agent Status</Text>
          <View style={[styles.badge, { backgroundColor: statusColor + "18" }]}>
            <Text style={[styles.badgeText, { color: statusColor }]}>{agentStatus}</Text>
          </View>
        </View>
        <View style={[styles.infoRow, styles.infoRowBorder]}>
          <Text style={styles.infoLabel}>Float Health</Text>
          <View style={[styles.badge, { backgroundColor: isLow ? "#FEE2E2" : "#D1FAE5" }]}>
            <Text style={[styles.badgeText, { color: isLow ? "#DC2626" : "#059669" }]}>
              {isLow ? "LOW" : "HEALTHY"}
            </Text>
          </View>
        </View>
        <View style={[styles.infoRow, styles.infoRowBorder]}>
          <Text style={styles.infoLabel}>Available</Text>
          <Text style={styles.infoValue}>{floatETB} ETB</Text>
        </View>
        <View style={[styles.infoRow, styles.infoRowBorder]}>
          <Text style={styles.infoLabel}>Pending Settlement</Text>
          <Text style={styles.infoValue}>{pendingETB} ETB</Text>
        </View>
        <View style={[styles.infoRow, styles.infoRowBorder]}>
          <Text style={styles.infoLabel}>Ceiling Limit</Text>
          <Text style={styles.infoValue}>{limitETB} ETB</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { paddingHorizontal: 20, gap: 16 },

  warningCard: {
    backgroundColor: "#FEF2F2",
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  warningText: { fontSize: 13, color: "#DC2626", fontWeight: "600" },

  pendingCard: {
    backgroundColor: "#FFFBEB",
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: "#FDE68A",
  },
  pendingText: { fontSize: 13, color: "#D97706", fontWeight: "600" },

  infoCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#E8EDF3",
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.03,
    shadowRadius: 12,
    elevation: 2,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  infoRowBorder: { borderTopWidth: 1, borderColor: "#F1F5F9" },
  infoLabel: { fontSize: 13, color: "#64748B", fontWeight: "500" },
  infoValue: { fontSize: 14, fontWeight: "700", color: "#1E293B" },
  badge: { borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4 },
  badgeText: { fontSize: 11, fontWeight: "800" },
});
