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
import { colors, spacing, radius, shadow, typography } from "../../../../src/theme/tokens";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { ArrowLeft01Icon, TickDouble01Icon, Alert01Icon, CloudDataSyncIcon, Loading02Icon } from "@hugeicons/core-free-icons";

type ItemOutcome = "PENDING" | "SYNCING" | "APPLIED" | "REJECTED";

interface DisplayOp {
  op: QueuedOperation;
  outcome: ItemOutcome;
  error?: string;
}

function statusConfig(outcome: ItemOutcome) {
  switch (outcome) {
    case "APPLIED":  return { color: colors.success, icon: TickDouble01Icon, label: "Applied" };
    case "REJECTED": return { color: colors.error, icon: Alert01Icon, label: "Rejected" };
    case "SYNCING":  return { color: colors.warning, icon: CloudDataSyncIcon, label: "Sending…" };
    default:         return { color: colors.textSecondary, icon: CloudDataSyncIcon, label: "Queued" };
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
      {/* Immersive Header */}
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
            <View style={[styles.chip, { backgroundColor: colors.success + "18", borderColor: colors.success + "40" }]}>
              <HugeiconsIcon icon={TickDouble01Icon} size={14} color={colors.success} strokeWidth={2.5} />
              <Text style={[styles.chipText, { color: colors.success }]}>
                {summary.applied} applied
              </Text>
            </View>
            {summary.rejected > 0 && (
              <View style={[styles.chip, { backgroundColor: colors.error + "18", borderColor: colors.error + "40" }]}>
                <HugeiconsIcon icon={Alert01Icon} size={14} color={colors.error} strokeWidth={2.5} />
                <Text style={[styles.chipText, { color: colors.error }]}>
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
              <HugeiconsIcon icon={TickDouble01Icon} size={48} color={colors.primaryLight} strokeWidth={1.5} />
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
  safe: { flex: 1, backgroundColor: colors.bg },

  header: {
    backgroundColor: colors.primaryDark,
    borderBottomLeftRadius: radius.xxl,
    borderBottomRightRadius: radius.xxl,
    paddingBottom: spacing.xl,
    ...shadow.lg,
  },
  headerRow: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: spacing.md, paddingTop: spacing.md, paddingBottom: spacing.lg,
  },
  backBtn: { width: 44, height: 44, justifyContent: "center", alignItems: "flex-start" },
  backIconCircle: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.15)",
    alignItems: "center", justifyContent: "center",
  },
  title: { ...typography.heading, fontSize: 18, color: "#FFF" },

  phaseBanner: {
    backgroundColor: "rgba(255,255,255,0.15)",
    paddingVertical: 14, paddingHorizontal: spacing.xl,
    marginHorizontal: spacing.md, borderRadius: radius.lg,
    borderWidth: 1, borderColor: "rgba(255,255,255,0.2)",
  },
  phaseBannerContent: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
  },
  phaseBannerDone:  { backgroundColor: colors.success, borderColor: colors.success },
  phaseBannerError: { backgroundColor: colors.error, borderColor: colors.error },
  phaseText: { color: "#FFF", fontWeight: "700", fontSize: 15, letterSpacing: 0.2 },

  body: {
    flex: 1,
    paddingTop: spacing.lg,
  },
  summaryRow: {
    flexDirection: "row", gap: spacing.sm,
    paddingHorizontal: spacing.md, marginBottom: spacing.md,
  },
  chip: { 
    flexDirection: "row", alignItems: "center", gap: 6,
    borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6,
    borderWidth: 1,
  },
  chipText: { fontWeight: "800", fontSize: 13, letterSpacing: 0.3 },

  list: { paddingHorizontal: spacing.md, paddingBottom: 40, gap: spacing.md },

  row: {
    backgroundColor: colors.surface, borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1, borderColor: colors.borderTranslucent,
    ...shadow.card,
  },
  rowContent: {
    flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between",
  },
  rowLeft: { flex: 1, marginRight: spacing.sm },
  rowRight: { alignItems: "flex-end" },
  opLabel: { fontSize: 16, fontWeight: "700", color: colors.textPrimary },
  capturedAt: { fontSize: 12, color: colors.textSecondary, marginTop: 4 },
  errorText: { fontSize: 13, color: colors.error, marginTop: 8, lineHeight: 18, backgroundColor: colors.error + "10", padding: 8, borderRadius: 8 },

  badge: {
    flexDirection: "row", alignItems: "center", gap: 4,
    borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4,
    borderWidth: 1,
  },
  badgeText: { fontSize: 11, fontWeight: "800", letterSpacing: 0.5 },

  emptyCard: {
    backgroundColor: colors.surface, borderRadius: radius.xl,
    padding: spacing.xxl, alignItems: "center", justifyContent: "center",
    borderWidth: 1, borderColor: colors.borderTranslucent,
    ...shadow.card,
  },
  emptyText: { fontSize: 16, fontWeight: "700", color: colors.textPrimary, marginTop: spacing.md },
});
