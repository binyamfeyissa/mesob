import { View, Text, TouchableOpacity, StyleSheet, Alert } from "react-native";
import { useState } from "react";
import { useRouter } from "expo-router";
import { operationQueue, type QueuedOperation } from "../../sync/queue";
import { colors, spacing, radius, shadow, typography } from "../../theme/tokens";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { ArrowReloadHorizontalIcon, TickDouble01Icon, Alert01Icon, CloudDataSyncIcon } from "@hugeicons/core-free-icons";

function formatOp(op: QueuedOperation): string {
  const msisdn = (op.payload as any).customer_msisdn ?? "";
  const amount = (op.payload as any).amount_minor;
  const etb = amount != null ? `${(amount / 100).toFixed(2)} ETB` : "";
  const label = op.type === "CASH_IN" ? "Cash In" : op.type === "CASH_OUT" ? "Cash Out" : "Onboard";
  return [label, msisdn, etb].filter(Boolean).join(" · ");
}

function statusConfig(status: QueuedOperation["status"]) {
  switch (status) {
    case "PENDING":  return { color: colors.warning, icon: CloudDataSyncIcon, label: "PENDING" };
    case "SYNCED":   return { color: colors.success, icon: TickDouble01Icon, label: "SYNCED" };
    case "REJECTED": return { color: colors.error, icon: Alert01Icon, label: "REJECTED" };
    default:         return { color: colors.textSecondary, icon: CloudDataSyncIcon, label: status };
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
            <HugeiconsIcon icon={ArrowReloadHorizontalIcon} size={16} color="#FFF" />
            <Text style={styles.syncBtnText}>Sync Now</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Queue list */}
      {ops.length === 0 ? (
        <View style={styles.emptyCard}>
          <HugeiconsIcon icon={TickDouble01Icon} size={48} color={colors.primaryLight} strokeWidth={1.5} />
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
                    <TouchableOpacity onPress={() => handleRetry(item.id)} style={[styles.actionBtn, { backgroundColor: colors.primary + "18" }]}>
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
                    }} style={[styles.actionBtn, { backgroundColor: colors.error + "18" }]}>
                      <Text style={[styles.actionText, { color: colors.error }]}>Dismiss</Text>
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
    flexDirection: "row", justifyContent: "space-between",
    alignItems: "center", marginBottom: spacing.md,
  },
  pageTitle: { ...typography.heading },
  pageSubtitle: { fontSize: 13, color: colors.textSecondary, marginTop: 2 },

  syncBtn: {
    backgroundColor: colors.primaryDark, borderRadius: radius.pill,
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
    alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 6, ...shadow.sm,
  },
  syncBtnText: { color: "#FFF", fontWeight: "700", fontSize: 13 },

  emptyCard: {
    backgroundColor: colors.surface, borderRadius: radius.xl,
    padding: spacing.xxl, alignItems: "center", justifyContent: "center",
    borderWidth: 1, borderColor: colors.borderTranslucent,
    ...shadow.card,
  },
  emptyText: { fontSize: 18, fontWeight: "700", color: colors.textPrimary, marginTop: spacing.md, marginBottom: 4 },
  emptySubtext: { fontSize: 14, color: colors.textSecondary },

  list: { gap: spacing.md },
  row: {
    backgroundColor: colors.surface, borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1, borderColor: colors.borderTranslucent,
    ...shadow.card,
  },
  rowContent: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start",
  },
  rowLeft: { flex: 1, marginRight: spacing.sm },
  rowRight: { alignItems: "flex-end" },
  opType: { fontSize: 16, fontWeight: "700", color: colors.textPrimary },
  capturedAt: { fontSize: 12, color: colors.textSecondary, marginTop: 4 },
  errorText: { fontSize: 13, color: colors.error, marginTop: 8, lineHeight: 18, backgroundColor: colors.error + "10", padding: 8, borderRadius: 8 },

  badge: { 
    flexDirection: "row", alignItems: "center", gap: 4,
    borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4,
    borderWidth: 1,
  },
  badgeText: { fontSize: 11, fontWeight: "800", letterSpacing: 0.5 },

  actionRow: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.lg, borderTopWidth: 1, borderTopColor: colors.borderTranslucent, paddingTop: spacing.md },
  actionBtn: { paddingVertical: 8, paddingHorizontal: 16, borderRadius: radius.md, flex: 1, alignItems: "center" },
  actionText: { fontSize: 14, fontWeight: "700" },
});
