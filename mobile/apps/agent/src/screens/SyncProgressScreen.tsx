import { useEffect, useRef, useState, type ReactElement } from "react";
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
import { useRouter } from "expo-router";
import { operationQueue, type QueuedOperation } from "../../../../src/sync/queue";
import { syncPendingOperations } from "../../../../src/sync/engine";
import { getAccessToken } from "../../../../src/api/client";
import { colors } from "../../../../src/theme/tokens";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { ArrowLeft01Icon, TickDouble01Icon, Alert01Icon, CloudSyncIcon } from "@hugeicons/core-free-icons";

type ItemOutcome = "PENDING" | "SYNCING" | "APPLIED" | "REJECTED";

interface DisplayOp {
  op: QueuedOperation;
  outcome: ItemOutcome;
  error?: string;
}

function statusConfig(outcome: ItemOutcome) {
  switch (outcome) {
    case "APPLIED":  return { color: "#10B981", icon: TickDouble01Icon, label: "Applied" };
    case "REJECTED": return { color: "#EF4444", icon: Alert01Icon, label: "Rejected" };
    case "SYNCING":  return { color: "#F59E0B", icon: CloudSyncIcon, label: "Sending…" };
    default:         return { color: "#64748B", icon: CloudSyncIcon, label: "Queued" };
  }
}

function formatOp(op: QueuedOperation): string {
  const msisdn = (op.payload as any).customer_msisdn ?? "";
  const amount = (op.payload as any).amount_minor;
  const etb = amount != null ? `${(amount / 100).toFixed(2)} ETB` : "";
  const label = op.type === "CASH_IN" ? "Cash In" : op.type === "CASH_OUT" ? "Cash Out" : "Onboard";
  return [label, msisdn, etb].filter(Boolean).join(" · ");
}

function OpRow({ item, anim }: { item: DisplayOp; anim: Animated.Value }): ReactElement {
  const config = statusConfig(item.outcome);
  return (
    <Animated.View style={[styles.row, { opacity: anim }]}>
      <View style={styles.rowContent}>
        <View style={styles.rowLeft}>
          <Text style={styles.opLabel}>{formatOp(item.op)}</Text>
          <Text style={styles.capturedAt}>
            {new Date(item.op.capturedAt).toLocaleString()}
          </Text>
          {item.error ? (
            <Text style={styles.errorText} numberOfLines={2}>{item.error}</Text>
          ) : null}
        </View>
        <View style={styles.rowRight}>
          <View style={[styles.badge, { backgroundColor: config.color + "18", borderColor: config.color + "40" }]}>
            {item.outcome === "SYNCING" ? (
              <ActivityIndicator size="small" color={config.color} />
            ) : (
              <HugeiconsIcon icon={config.icon} size={12} color={config.color} strokeWidth={2} />
            )}
            <Text style={[styles.badgeText, { color: config.color }]}>{config.label}</Text>
          </View>
        </View>
      </View>
    </Animated.View>
  );
}

export function SyncProgressScreen(): ReactElement {
  const router = useRouter();
  const pending = useRef(operationQueue.getPending());

  const [items, setItems] = useState<DisplayOp[]>(
    pending.current.map((op) => ({ op, outcome: "PENDING" as ItemOutcome }))
  );
  const [phase, setPhase] = useState<"idle" | "uploading" | "processing" | "done">("idle");
  const [summary, setSummary] = useState<{ applied: number; rejected: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const anims = useRef<Map<string, Animated.Value>>(new Map());

  // Initialize an animation value for each op
  for (const op of pending.current) {
    if (!anims.current.has(op.id)) {
      anims.current.set(op.id, new Animated.Value(0.4));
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

  useEffect(() => {
    if (pending.current.length === 0) {
      setPhase("done");
      setSummary({ applied: 0, rejected: 0 });
      return;
    }

    let cancelled = false;

    async function run() {
      const token = getAccessToken();
      if (!token) {
        setError("Not signed in — please log in again.");
        return;
      }

      setPhase("uploading");
      // Mark all as SYNCING while uploading
      setItems((prev) => prev.map((item) => ({ ...item, outcome: "SYNCING" })));

      try {
        let appliedCount = 0;
        let rejectedCount = 0;

        const result = await syncPendingOperations(token, (id, outcome, err) => {
          if (cancelled) return;
          setPhase("processing");
          updateOutcome(id, outcome, err);
          if (outcome === "APPLIED") appliedCount++;
          else rejectedCount++;
        });

        if (!cancelled) {
          // Any items still showing SYNCING got no response from server
          setItems((prev) =>
            prev.map((item) =>
              item.outcome === "SYNCING" ? { ...item, outcome: "PENDING" } : item
            )
          );
          setPhase("done");
          setSummary({ applied: result.appliedCount, rejected: result.rejectedCount });
        }
      } catch (e: unknown) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Sync failed — try again.");
          setItems((prev) =>
            prev.map((item) =>
              item.outcome === "SYNCING" ? { ...item, outcome: "PENDING" } : item
            )
          );
          setPhase("done");
        }
      }
    }

    run();
    return () => { cancelled = true; };
  }, []);

  const phaseLabel =
    phase === "uploading"  ? "Uploading operations…" :
    phase === "processing" ? "Processing results…"   :
    phase === "done"       ? "Sync complete"          : "Preparing…";

  return (
    <View style={styles.safe}>
      {/* Header */}
      <View style={styles.header}>
        <SafeAreaView edges={["top"]} />
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} accessibilityRole="button">
            <View style={styles.backIconCircle}>
              <HugeiconsIcon icon={ArrowLeft01Icon} size={20} color="#FFF" />
            </View>
          </TouchableOpacity>
          <Text style={styles.title}>Sync Progress</Text>
          <View style={{ width: 44 }} />
        </View>

        {/* Phase banner */}
        <View style={[styles.phaseBanner, phase === "done" && !error && styles.phaseBannerDone, error && styles.phaseBannerError]}>
          <View style={styles.phaseBannerContent}>
            {phase !== "done" && <ActivityIndicator size="small" color="#FFF" style={{ marginRight: 12 }} />}
            <Text style={styles.phaseText}>{error ?? phaseLabel}</Text>
          </View>
        </View>
      </View>

      <View style={styles.body}>
        {/* Summary chips */}
        {summary && (
          <View style={styles.summaryRow}>
            <View style={[styles.chip, { backgroundColor: "#ECFDF5", borderColor: "#A7F3D0" }]}>
              <HugeiconsIcon icon={TickDouble01Icon} size={14} color="#059669" strokeWidth={2.5} />
              <Text style={[styles.chipText, { color: "#059669" }]}>
                {summary.applied} applied
              </Text>
            </View>
            {summary.rejected > 0 && (
              <View style={[styles.chip, { backgroundColor: "#FEF2F2", borderColor: "#FECACA" }]}>
                <HugeiconsIcon icon={Alert01Icon} size={14} color="#DC2626" strokeWidth={2.5} />
                <Text style={[styles.chipText, { color: "#DC2626" }]}>
                  {summary.rejected} rejected
                </Text>
              </View>
            )}
          </View>
        )}

        {/* Per-op list */}
        <ScrollView
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
        >
          {items.length === 0 ? (
            <View style={styles.emptyCard}>
              <HugeiconsIcon icon={TickDouble01Icon} size={42} color={colors.primary} strokeWidth={1.5} />
              <Text style={styles.emptyText}>Nothing to sync</Text>
            </View>
          ) : (
            items.map((item) => (
              <OpRow
                key={item.op.id}
                item={item}
                anim={anims.current.get(item.op.id) ?? new Animated.Value(1)}
              />
            ))
          )}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F9FAFC" },

  header: {
    backgroundColor: colors.primary,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    paddingBottom: 20,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 4,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 16,
  },
  backBtn: { width: 44, height: 44, justifyContent: "center", alignItems: "flex-start" },
  backIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontSize: 18, fontWeight: "800", color: "#FFFFFF", letterSpacing: -0.3 },

  phaseBanner: {
    backgroundColor: "rgba(255,255,255,0.14)",
    paddingVertical: 12,
    paddingHorizontal: 20,
    marginHorizontal: 20,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
  },
  phaseBannerContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  phaseBannerDone:  { backgroundColor: "rgba(16, 185, 129, 0.2)", borderColor: "rgba(16, 185, 129, 0.4)" },
  phaseBannerError: { backgroundColor: "rgba(239, 68, 68, 0.2)", borderColor: "rgba(239, 68, 68, 0.4)" },
  phaseText: { color: "#FFFFFF", fontWeight: "800", fontSize: 14, letterSpacing: 0.2 },

  body: {
    flex: 1,
    paddingTop: 16,
  },
  summaryRow: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 20,
    marginBottom: 14,
  },
  chip: { 
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
  },
  chipText: { fontWeight: "800", fontSize: 12, letterSpacing: 0.3 },

  list: { paddingHorizontal: 20, paddingBottom: 40, gap: 12 },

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
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  rowLeft: { flex: 1, marginRight: 12 },
  rowRight: { alignItems: "flex-end" },
  opLabel: { fontSize: 15, fontWeight: "700", color: "#1E293B" },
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
  emptyText: { fontSize: 16, fontWeight: "800", color: "#1E293B", marginTop: 12 },
});
