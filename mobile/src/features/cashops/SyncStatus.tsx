import { View, Text, TouchableOpacity, StyleSheet, Alert } from "react-native";
import { useState } from "react";
import { useRouter } from "expo-router";
import { operationQueue, type QueuedOperation } from "../../sync/queue";
import { colors } from "../../theme/tokens";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { ArrowReloadHorizontalIcon, TickDouble01Icon, Alert01Icon, CloudSyncIcon } from "@hugeicons/core-free-icons";

function formatOp(op: QueuedOperation): string {
  const msisdn = (op.payload as any).customer_msisdn ?? "";
  const amount = (op.payload as any).amount_minor;
  const etb = amount != null ? `${(amount / 100).toFixed(2)} ETB` : "";
  const label = op.type === "CASH_IN" ? "Cash In" : op.type === "CASH_OUT" ? "Cash Out" : "Onboard";
  return [label, msisdn, etb].filter(Boolean).join(" · ");
}

function statusConfig(status: QueuedOperation["status"]) {
  switch (status) {
    case "PENDING":  return { color: "#F59E0B", icon: CloudSyncIcon, label: "PENDING" };
    case "SYNCED":   return { color: "#10B981", icon: TickDouble01Icon, label: "SYNCED" };
    case "REJECTED": return { color: "#EF4444", icon: Alert01Icon, label: "REJECTED" };
    default:         return { color: "#64748B", icon: CloudSyncIcon, label: status };
  }
}

export function SyncStatus() {
  const router = useRouter();
  const [ops, setOps] = useState<QueuedOperation[]>(() => operationQueue.getAll());
  const pendingCount = ops.filter((o) => o.status === "PENDING").length;
  const rejectedCount = ops.filter((o) => o.status === "REJECTED").length;

  const refresh = () => setOps([...operationQueue.getAll()]);

  const handleDismiss = (id: string) => {
    operationQueue.dismiss(id);
    refresh();
  };

  const handleRetry = (id: string) => {
    operationQueue.resetToPending(id);
    refresh();
  };

  return (
    <View style={styles.wrapper}>
      {/* Header */}
      <View style={styles.pageHeader}>
        <View>
          <Text style={styles.pageTitle}>Offline Queue</Text>
          <Text style={styles.pageSubtitle}>
            {pendingCount} pending{rejectedCount > 0 ? ` · ${rejectedCount} rejected` : ""}
          </Text>
        </View>
        {pendingCount > 0 && (
          <TouchableOpacity
            style={styles.syncBtn}
            onPress={() => router.push("/(tabs)/sync-progress")}
            accessibilityRole="button"
          >
            <HugeiconsIcon icon={ArrowReloadHorizontalIcon} size={15} color="#FFF" />
            <Text style={styles.syncBtnText}>Sync Now</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Queue list */}
      {ops.length === 0 ? (
        <View style={styles.emptyCard}>
          <HugeiconsIcon icon={TickDouble01Icon} size={42} color={colors.primary} strokeWidth={1.5} />
          <Text style={styles.emptyText}>All caught up</Text>
          <Text style={styles.emptySubtext}>No pending or rejected operations.</Text>
        </View>
      ) : (
        <View style={styles.list}>
          {ops.map((item) => {
            const config = statusConfig(item.status);
            return (
              <View key={item.id} style={styles.row}>
                <View style={styles.rowContent}>
                  <View style={styles.rowLeft}>
                    <Text style={styles.opType}>{formatOp(item)}</Text>
                    <Text style={styles.capturedAt}>
                      {new Date(item.capturedAt).toLocaleString()}
                    </Text>
                    {item.syncError ? (
                      <Text style={styles.errorText} numberOfLines={2}>
                        {item.syncError}
                      </Text>
                    ) : null}
                  </View>

                  <View style={styles.rowRight}>
                    <View style={[styles.badge, { backgroundColor: config.color + "18", borderColor: config.color + "40" }]}>
                      <HugeiconsIcon icon={config.icon} size={12} color={config.color} strokeWidth={2} />
                      <Text style={[styles.badgeText, { color: config.color }]}>{config.label}</Text>
                    </View>
                  </View>
                </View>

                {item.status === "REJECTED" && (
                  <View style={styles.actionRow}>
                    <TouchableOpacity onPress={() => handleRetry(item.id)} style={[styles.actionBtn, { backgroundColor: "#EEF4FF" }]}>
                      <Text style={[styles.actionText, { color: colors.primary }]}>Retry Sync</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => {
                      Alert.alert(
                        "Dismiss",
                        "Remove this rejected operation from the queue?",
                        [
                          { text: "Cancel", style: "cancel" },
                          { text: "Dismiss", style: "destructive", onPress: () => handleDismiss(item.id) },
                        ]
                      );
                    }} style={[styles.actionBtn, { backgroundColor: "#FEF2F2" }]}>
                      <Text style={[styles.actionText, { color: "#DC2626" }]}>Dismiss</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { width: "100%" },

  pageHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  pageTitle: { fontSize: 18, fontWeight: "800", color: "#1E293B" },
  pageSubtitle: { fontSize: 12, color: "#64748B", marginTop: 2 },

  syncBtn: {
    backgroundColor: colors.primary,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 6,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 3,
  },
  syncBtnText: { color: "#FFFFFF", fontWeight: "800", fontSize: 13 },

  emptyCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 32,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#E8EDF3",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.03,
    shadowRadius: 12,
    elevation: 2,
  },
  emptyText: { fontSize: 16, fontWeight: "800", color: "#1E293B", marginTop: 12, marginBottom: 2 },
  emptySubtext: { fontSize: 13, color: "#64748B" },

  list: { gap: 12 },
  row: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E8EDF3",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.03,
    shadowRadius: 12,
    elevation: 2,
  },
  rowContent: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  rowLeft: { flex: 1, marginRight: 12 },
  rowRight: { alignItems: "flex-end" },
  opType: { fontSize: 15, fontWeight: "700", color: "#1E293B" },
  capturedAt: { fontSize: 11, color: "#64748B", marginTop: 4 },
  errorText: { fontSize: 12, color: "#DC2626", marginTop: 8, lineHeight: 16, backgroundColor: "#FEF2F2", padding: 8, borderRadius: 8 },

  badge: { 
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
  },
  badgeText: { fontSize: 10, fontWeight: "800", letterSpacing: 0.5 },

  actionRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 14,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
    paddingTop: 12,
  },
  actionBtn: { paddingVertical: 8, paddingHorizontal: 16, borderRadius: 12, flex: 1, alignItems: "center" },
  actionText: { fontSize: 13, fontWeight: "800" },
});
