import { useCallback, useEffect, useRef, useState, type ReactElement } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Animated,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { operationQueue, type QueuedOperation } from "../../../../src/sync/queue";
import { syncPendingOperations } from "../../../../src/sync/engine";
import { getAccessToken } from "../../../../src/api/client";
import { HugeiconsIcon } from "@hugeicons/react-native";
import {
  ArrowLeft01Icon,
  TickDouble01Icon,
  Alert01Icon,
  CloudSyncIcon,
  Coins01Icon,
  SentIcon,
  User01Icon,
  Delete01Icon,
  RefreshIcon,
  CheckmarkCircle02Icon,
} from "@hugeicons/core-free-icons";

type ItemOutcome = "PENDING" | "SYNCING" | "APPLIED" | "REJECTED";

interface DisplayOp {
  op: QueuedOperation;
  outcome: ItemOutcome;
  error?: string;
}

function statusConfig(outcome: ItemOutcome) {
  switch (outcome) {
    case "APPLIED":
      return { color: "#10B981", bg: "#ECFDF5", border: "#A7F3D0", icon: TickDouble01Icon, label: "Applied" };
    case "REJECTED":
      return { color: "#EF4444", bg: "#FEF2F2", border: "#FECACA", icon: Alert01Icon, label: "Rejected" };
    case "SYNCING":
      return { color: "#3B82F6", bg: "#EFF6FF", border: "#BFDBFE", icon: CloudSyncIcon, label: "Syncing…" };
    default:
      return { color: "#64748B", bg: "#F8FAFC", border: "#E2E8F0", icon: CloudSyncIcon, label: "Queued" };
  }
}

function getOpDetails(op: QueuedOperation) {
  const payload = op.payload as any;
  const msisdn = payload.user_msisdn || payload.customer_msisdn || payload.msisdn || "";
  const amount = payload.amount_minor;
  const etb = amount != null ? `${(amount / 100).toLocaleString("en-US", { minimumFractionDigits: 2 })} ETB` : "";

  let typeLabel = "Operation";
  let icon = Coins01Icon;
  let iconBg = "#EFF6FF";
  let iconColor = "#173B8F";

  if (op.type === "CASH_IN") {
    typeLabel = "Cash Deposit";
    icon = Coins01Icon;
    iconBg = "#ECFDF5";
    iconColor = "#059669";
  } else if (op.type === "CASH_OUT") {
    typeLabel = "Cash Withdrawal";
    icon = SentIcon;
    iconBg = "#FEF3C7";
    iconColor = "#D97706";
  } else if (op.type === "ONBOARD") {
    typeLabel = "Customer Onboard";
    icon = User01Icon;
    iconBg = "#F3E8FF";
    iconColor = "#9333EA";
  }

  return { typeLabel, msisdn, etb, icon, iconBg, iconColor };
}

function OpRow({
  item,
  anim,
  onRemove,
}: {
  item: DisplayOp;
  anim: Animated.Value;
  onRemove?: (id: string) => void;
}): ReactElement {
  const config = statusConfig(item.outcome);
  const details = getOpDetails(item.op);
  const IconComponent = details.icon;

  return (
    <Animated.View style={[styles.cardRow, { opacity: anim }]}>
      <View style={styles.cardHeader}>
        <View style={styles.cardHeaderLeft}>
          <View style={[styles.typeIconContainer, { backgroundColor: details.iconBg }]}>
            <HugeiconsIcon icon={IconComponent} size={18} color={details.iconColor} />
          </View>
          <View>
            <Text style={styles.typeLabel}>{details.typeLabel}</Text>
            <Text style={styles.capturedAt}>
              {new Date(item.op.capturedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} ·{" "}
              {new Date(item.op.capturedAt).toLocaleDateString()}
            </Text>
          </View>
        </View>

        <View style={[styles.badge, { backgroundColor: config.bg, borderColor: config.border }]}>
          {item.outcome === "SYNCING" ? (
            <ActivityIndicator size="small" color={config.color} style={{ marginRight: 4 }} />
          ) : (
            <HugeiconsIcon icon={config.icon} size={12} color={config.color} />
          )}
          <Text style={[styles.badgeText, { color: config.color }]}>{config.label}</Text>
        </View>
      </View>

      {/* Main Info */}
      <View style={styles.cardBody}>
        {details.msisdn ? (
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>Customer:</Text>
            <Text style={styles.infoVal}>{details.msisdn}</Text>
          </View>
        ) : null}

        {details.etb ? (
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>Amount:</Text>
            <Text style={styles.amountVal}>{details.etb}</Text>
          </View>
        ) : null}
      </View>

      {/* Error callout if rejected */}
      {item.outcome === "REJECTED" && item.error ? (
        <View style={styles.errorBox}>
          <View style={styles.errorBoxHeader}>
            <HugeiconsIcon icon={Alert01Icon} size={14} color="#DC2626" />
            <Text style={styles.errorBoxTitle}>Server Error</Text>
          </View>
          <Text style={styles.errorBoxMessage}>{item.error}</Text>
          {onRemove && (
            <TouchableOpacity
              style={styles.discardBtn}
              onPress={() => onRemove(item.op.id)}
            >
              <HugeiconsIcon icon={Delete01Icon} size={13} color="#DC2626" />
              <Text style={styles.discardBtnText}>Discard Item</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : null}
    </Animated.View>
  );
}

export function SyncProgressScreen(): ReactElement {
  const router = useRouter();

  const [items, setItems] = useState<DisplayOp[]>(() =>
    operationQueue.getAll().map((op) => ({
      op,
      outcome: (op.status as ItemOutcome) || "PENDING",
      error: op.syncError,
    }))
  );
  const [isSyncing, setIsSyncing] = useState(false);
  const [, setSummary] = useState<{ applied: number; rejected: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const anims = useRef<Map<string, Animated.Value>>(new Map());

  for (const item of items) {
    if (!anims.current.has(item.op.id)) {
      anims.current.set(item.op.id, new Animated.Value(1));
    }
  }

  function animateIn(id: string) {
    const anim = anims.current.get(id);
    if (anim) Animated.spring(anim, { toValue: 1, useNativeDriver: true, tension: 80, friction: 8 }).start();
  }

  function updateOutcome(id: string, outcome: ItemOutcome, err?: string) {
    setItems((prev) =>
      prev.map((item) =>
        item.op.id === id ? { ...item, outcome, error: err } : item
      )
    );
    animateIn(id);
  }

  const triggerSync = async () => {
    const token = getAccessToken();
    if (!token) {
      setError("Not signed in — please log in again.");
      return;
    }

    const opsToSync = operationQueue.getPending();
    if (opsToSync.length === 0) return;

    setIsSyncing(true);
    setError(null);
    setItems(
      operationQueue.getAll().map((op) => ({
        op,
        outcome: op.status === "PENDING" ? ("SYNCING" as ItemOutcome) : (op.status as ItemOutcome),
        error: op.syncError,
      }))
    );

    try {
      const result = await syncPendingOperations(token, (id, outcome, err) => {
        updateOutcome(id, outcome, err);
      });
      setSummary({ applied: result.appliedCount, rejected: result.rejectedCount });
    } catch (e: any) {
      setError(e?.message || "Sync failed — please check connection.");
      setItems(
        operationQueue.getAll().map((op) => ({
          op,
          outcome: (op.status as ItemOutcome) || "PENDING",
          error: op.syncError,
        }))
      );
    } finally {
      setIsSyncing(false);
    }
  };

  const handleDiscardItem = (id: string) => {
    operationQueue.dismiss(id);
    setItems((prev) => prev.filter((item) => item.op.id !== id));
  };

  useFocusEffect(
    useCallback(() => {
      const allOps = operationQueue.getAll();
      setItems(
        allOps.map((op) => ({
          op,
          outcome: (op.status as ItemOutcome) || "PENDING",
          error: op.syncError,
        }))
      );
    }, [])
  );

  useEffect(() => {
    const allOps = operationQueue.getAll();
    setItems(
      allOps.map((op) => ({
        op,
        outcome: (op.status as ItemOutcome) || "PENDING",
        error: op.syncError,
      }))
    );
    if (operationQueue.getPending().length > 0) {
      triggerSync();
    }
  }, []);

  const totalOps = items.length;
  const appliedCount = items.filter((i) => i.outcome === "APPLIED").length;
  const rejectedCount = items.filter((i) => i.outcome === "REJECTED").length;
  const pendingCount = items.filter((i) => i.outcome === "PENDING" || i.outcome === "SYNCING").length;

  return (
    <View style={styles.safe}>
      {/* Navigation Header */}
      <View style={styles.topBar}>
        <SafeAreaView edges={["top"]} />
        <View style={styles.topBarRow}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <HugeiconsIcon icon={ArrowLeft01Icon} size={20} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.screenTitle}>Offline Sync Center</Text>
          <View style={{ width: 36 }} />
        </View>

        {/* Hero Control Card */}
        <View style={styles.heroCard}>
          <View style={styles.heroHeaderRow}>
            <View>
              <Text style={styles.heroSub}>QUEUE STATUS</Text>
              <Text style={styles.heroTitle}>
                {isSyncing
                  ? "Syncing Operations…"
                  : pendingCount > 0
                  ? `${pendingCount} Pending`
                  : "All Ops Synced"}
              </Text>
            </View>

            <TouchableOpacity
              style={[styles.syncActionBtn, isSyncing && styles.syncActionBtnDisabled]}
              onPress={triggerSync}
              disabled={isSyncing || pendingCount === 0}
            >
              {isSyncing ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <HugeiconsIcon icon={RefreshIcon} size={14} color="#FFFFFF" />
                  <Text style={styles.syncActionBtnText}>Sync Now</Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          {/* Metrics summary */}
          <View style={styles.metricsRow}>
            <View style={styles.metricCell}>
              <Text style={styles.metricVal}>{totalOps}</Text>
              <Text style={styles.metricLabel}>Total Ops</Text>
            </View>
            <View style={styles.metricDivider} />
            <View style={styles.metricCell}>
              <Text style={[styles.metricVal, { color: "#10B981" }]}>{appliedCount}</Text>
              <Text style={styles.metricLabel}>Applied</Text>
            </View>
            <View style={styles.metricDivider} />
            <View style={styles.metricCell}>
              <Text style={[styles.metricVal, { color: rejectedCount > 0 ? "#EF4444" : "#64748B" }]}>
                {rejectedCount}
              </Text>
              <Text style={styles.metricLabel}>Rejected</Text>
            </View>
          </View>
        </View>
      </View>

      {/* Main List */}
      <ScrollView contentContainerStyle={styles.listContainer} showsVerticalScrollIndicator={false}>
        {error ? (
          <View style={styles.globalErrorCard}>
            <HugeiconsIcon icon={Alert01Icon} size={18} color="#DC2626" />
            <Text style={styles.globalErrorText}>{error}</Text>
          </View>
        ) : null}

        {items.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconBg}>
              <HugeiconsIcon icon={CheckmarkCircle02Icon} size={32} color="#10B981" />
            </View>
            <Text style={styles.emptyTitle}>All Operations Synced!</Text>
            <Text style={styles.emptySubtitle}>
              There are no pending offline cash operations in queue. All transactions have settled to the server.
            </Text>
            <TouchableOpacity style={styles.returnBtn} onPress={() => router.back()}>
              <Text style={styles.returnBtnText}>Return to Dashboard</Text>
            </TouchableOpacity>
          </View>
        ) : (
          items.map((item) => (
            <OpRow
              key={item.op.id}
              item={item}
              anim={anims.current.get(item.op.id) ?? new Animated.Value(1)}
              onRemove={handleDiscardItem}
            />
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },

  topBar: {
    backgroundColor: "#173B8F",
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    paddingBottom: 16,
  },

  topBarRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 10,
  },

  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255, 255, 255, 0.15)",
    alignItems: "center",
    justifyContent: "center",
  },

  screenTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#FFFFFF",
  },

  heroCard: {
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    marginHorizontal: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
    padding: 14,
    marginTop: 6,
  },

  heroHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },

  heroSub: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.8,
    color: "#93C5FD",
  },

  heroTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: "#FFFFFF",
    marginTop: 2,
  },

  syncActionBtn: {
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.3)",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },

  syncActionBtnDisabled: {
    opacity: 0.5,
  },

  syncActionBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#FFFFFF",
  },

  metricsRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },

  metricCell: {
    flex: 1,
    alignItems: "center",
  },

  metricVal: {
    fontSize: 14,
    fontWeight: "800",
    color: "#0F172A",
  },

  metricLabel: {
    fontSize: 9,
    fontWeight: "700",
    color: "#64748B",
    marginTop: 1,
  },

  metricDivider: {
    width: 1,
    height: 18,
    backgroundColor: "#E2E8F0",
  },

  listContainer: {
    padding: 16,
    paddingBottom: 40,
    gap: 10,
  },

  globalErrorCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
    borderRadius: 12,
    padding: 12,
    gap: 8,
    marginBottom: 6,
  },

  globalErrorText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "600",
    color: "#DC2626",
  },

  cardRow: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    padding: 14,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2,
  },

  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },

  cardHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },

  typeIconContainer: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },

  typeLabel: {
    fontSize: 13,
    fontWeight: "800",
    color: "#0F172A",
  },

  capturedAt: {
    fontSize: 10,
    color: "#64748B",
    marginTop: 1,
  },

  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
  },

  badgeText: {
    fontSize: 10,
    fontWeight: "800",
  },

  cardBody: {
    backgroundColor: "#F8FAFC",
    borderRadius: 10,
    padding: 10,
    gap: 6,
  },

  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  infoKey: {
    fontSize: 11,
    color: "#64748B",
    fontWeight: "600",
  },

  infoVal: {
    fontSize: 11,
    fontWeight: "700",
    color: "#0F172A",
  },

  amountVal: {
    fontSize: 12,
    fontWeight: "800",
    color: "#173B8F",
  },

  errorBox: {
    backgroundColor: "#FEF2F2",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#FECACA",
    padding: 10,
    marginTop: 10,
  },

  errorBoxHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 4,
  },

  errorBoxTitle: {
    fontSize: 11,
    fontWeight: "800",
    color: "#DC2626",
  },

  errorBoxMessage: {
    fontSize: 11,
    color: "#991B1B",
    lineHeight: 16,
  },

  discardBtn: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#FCA5A5",
    gap: 4,
    marginTop: 8,
  },

  discardBtnText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#DC2626",
  },

  emptyContainer: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 24,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    marginTop: 20,
  },

  emptyIconBg: {
    width: 60,
    height: 60,
    borderRadius: 20,
    backgroundColor: "#ECFDF5",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },

  emptyTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0F172A",
  },

  emptySubtitle: {
    fontSize: 11,
    color: "#64748B",
    textAlign: "center",
    lineHeight: 16,
    marginTop: 6,
    marginBottom: 18,
    paddingHorizontal: 16,
  },

  returnBtn: {
    height: 42,
    paddingHorizontal: 20,
    borderRadius: 12,
    backgroundColor: "#173B8F",
    alignItems: "center",
    justifyContent: "center",
  },

  returnBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#FFFFFF",
  },
});
