import { View, Text, TouchableOpacity, StyleSheet, Alert } from "react-native";
import { useCallback, useState } from "react";
import { useFocusEffect, useRouter } from "expo-router";
import { operationQueue, type QueuedOperation } from "../../sync/queue";
import { colors } from "../../theme/tokens";
import { HugeiconsIcon } from "@hugeicons/react-native";
import {
  ArrowReloadHorizontalIcon,
  TickDouble01Icon,
  Alert01Icon,
  CloudSyncIcon,
  CheckmarkCircle02Icon,
  Coins01Icon,
  SentIcon,
  User01Icon,
} from "@hugeicons/core-free-icons";

function formatOp(op: QueuedOperation): string {
  const payload = op.payload as any;
  const msisdn = payload.user_msisdn || payload.customer_msisdn || payload.msisdn || "";
  const amount = payload.amount_minor;
  const etb = amount != null ? `${(amount / 100).toLocaleString("en-US", { minimumFractionDigits: 2 })} ETB` : "";

  let label = "Operation";
  if (op.type === "CASH_IN") label = "Cash Deposit";
  else if (op.type === "CASH_OUT") label = "Cash Withdrawal";
  else if (op.type === "ONBOARD") label = "Onboard";

  return [label, msisdn, etb].filter(Boolean).join(" · ");
}

function statusConfig(status: QueuedOperation["status"]) {
  switch (status) {
    case "PENDING":
      return { color: "#D97706", bg: "#FFF7ED", border: "#FED7AA", icon: CloudSyncIcon, label: "PENDING" };
    case "SYNCED":
      return { color: "#059669", bg: "#ECFDF5", border: "#A7F3D0", icon: TickDouble01Icon, label: "SYNCED" };
    case "REJECTED":
      return { color: "#DC2626", bg: "#FEF2F2", border: "#FECACA", icon: Alert01Icon, label: "REJECTED" };
    default:
      return { color: "#64748B", bg: "#F8FAFC", border: "#E2E8F0", icon: CloudSyncIcon, label: status };
  }
}

export function SyncStatus() {
  const router = useRouter();
  const [ops, setOps] = useState<QueuedOperation[]>(() => operationQueue.getAll());
  const pendingCount = ops.filter((o) => o.status === "PENDING").length;
  const rejectedCount = ops.filter((o) => o.status === "REJECTED").length;

  const refresh = () => setOps([...operationQueue.getAll()]);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [])
  );

  const handleDismiss = (id: string) => {
    operationQueue.dismiss(id);
    refresh();
  };

  const handleRetry = (id: string) => {
    operationQueue.resetToPending(id);
    refresh();
  };

  const activeOps = ops.filter((o) => o.status !== "SYNCED");

  return (
    <View style={styles.wrapper}>
      {/* Header */}
      <View style={styles.pageHeader}>
        <View>
          <Text style={styles.pageTitle}>Offline Queue</Text>
          <Text style={styles.pageSubtitle}>
            {activeOps.length > 0
              ? `${pendingCount} pending · ${rejectedCount} rejected`
              : "All operations settled to server"}
          </Text>
        </View>

        {activeOps.length > 0 && (
          <TouchableOpacity
            style={styles.syncBtn}
            onPress={() => router.push("/(tabs)/sync-progress" as any)}
            accessibilityRole="button"
          >
            <HugeiconsIcon icon={ArrowReloadHorizontalIcon} size={14} color="#FFFFFF" />
            <Text style={styles.syncBtnText}>Sync Now</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Empty State Banner (Compact & Premium) */}
      {activeOps.length === 0 ? (
        <View style={styles.syncedBanner}>
          <View style={styles.syncedIconBg}>
            <HugeiconsIcon icon={CheckmarkCircle02Icon} size={20} color="#059669" />
          </View>
          <View style={styles.syncedTextWrap}>
            <Text style={styles.syncedTitle}>System Synced</Text>
            <Text style={styles.syncedSubtitle}>All offline cash operations have been settled.</Text>
          </View>
          <View style={styles.readyBadge}>
            <Text style={styles.readyBadgeText}>READY</Text>
          </View>
        </View>
      ) : (
        /* Queue Active List */
        <View style={styles.list}>
          {activeOps.map((item) => {
            const config = statusConfig(item.status);
            const isCashIn = item.type === "CASH_IN";
            const isCashOut = item.type === "CASH_OUT";
            const IconComp = isCashIn ? Coins01Icon : isCashOut ? SentIcon : User01Icon;

            return (
              <View key={item.id} style={styles.row}>
                <View style={styles.rowContent}>
                  <View style={styles.iconBox}>
                    <HugeiconsIcon
                      icon={IconComp}
                      size={18}
                      color={isCashIn ? "#059669" : isCashOut ? "#D97706" : "#7C3AED"}
                    />
                  </View>

                  <View style={styles.rowLeft}>
                    <Text style={styles.opType}>{formatOp(item)}</Text>
                    <Text style={styles.capturedAt}>
                      {new Date(item.capturedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} ·{" "}
                      {new Date(item.capturedAt).toLocaleDateString()}
                    </Text>

                    {item.syncError ? (
                      <View style={styles.errorContainer}>
                        <HugeiconsIcon icon={Alert01Icon} size={12} color="#DC2626" />
                        <Text style={styles.errorText} numberOfLines={2}>
                          {item.syncError}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  <View style={styles.rowRight}>
                    <View style={[styles.badge, { backgroundColor: config.bg, borderColor: config.border }]}>
                      <HugeiconsIcon icon={config.icon} size={11} color={config.color} />
                      <Text style={[styles.badgeText, { color: config.color }]}>{config.label}</Text>
                    </View>
                  </View>
                </View>

                {item.status === "REJECTED" && (
                  <View style={styles.actionRow}>
                    <TouchableOpacity
                      onPress={() => handleRetry(item.id)}
                      style={[styles.actionBtn, { backgroundColor: "#EFF6FF", borderColor: "#BFDBFE" }]}
                    >
                      <Text style={[styles.actionText, { color: "#173B8F" }]}>Retry Sync</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      onPress={() => {
                        Alert.alert("Dismiss Operation", "Remove this rejected operation from queue?", [
                          { text: "Cancel", style: "cancel" },
                          { text: "Dismiss", style: "destructive", onPress: () => handleDismiss(item.id) },
                        ]);
                      }}
                      style={[styles.actionBtn, { backgroundColor: "#FEF2F2", borderColor: "#FECACA" }]}
                    >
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
  wrapper: {
    width: "100%",
  },

  pageHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },

  pageTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0F172A",
  },

  pageSubtitle: {
    fontSize: 11,
    color: "#64748B",
    marginTop: 1,
  },

  syncBtn: {
    height: 32,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: "#173B8F",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },

  syncBtnText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 11,
  },

  syncedBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ECFDF5",
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: "#A7F3D0",
    gap: 10,
  },

  syncedIconBg: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },

  syncedTextWrap: {
    flex: 1,
  },

  syncedTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: "#065F46",
  },

  syncedSubtitle: {
    fontSize: 10,
    color: "#047857",
    marginTop: 1,
  },

  readyBadge: {
    backgroundColor: "#D1FAE5",
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#6EE7B7",
  },

  readyBadgeText: {
    fontSize: 9,
    fontWeight: "800",
    color: "#065F46",
    letterSpacing: 0.5,
  },

  list: {
    gap: 10,
  },

  row: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2,
  },

  rowContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "#F8FAFC",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },

  rowLeft: {
    flex: 1,
    marginRight: 8,
  },

  rowRight: {
    alignItems: "flex-end",
  },

  opType: {
    fontSize: 13,
    fontWeight: "800",
    color: "#0F172A",
  },

  capturedAt: {
    fontSize: 10,
    color: "#64748B",
    marginTop: 2,
  },

  errorContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FEF2F2",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    gap: 4,
    marginTop: 6,
  },

  errorText: {
    fontSize: 10,
    fontWeight: "600",
    color: "#DC2626",
    flex: 1,
  },

  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
  },

  badgeText: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.5,
  },

  actionRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
  },

  actionBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    flex: 1,
    alignItems: "center",
    borderWidth: 1,
  },

  actionText: {
    fontSize: 11,
    fontWeight: "700",
  },
});
