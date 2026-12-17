/**
 * Offline sync center — Kinetik Phase 3. Timeline of queue items with
 * filter chips, retry (resetToPending + engine) and discard.
 * Sync engine calls and auto-sync on mount preserved exactly.
 */
import { useCallback, useEffect, useState, type ReactElement } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { operationQueue, type QueuedOperation } from "../../../../src/sync/queue";
import { syncPendingOperations } from "../../../../src/sync/engine";
import { getAccessToken } from "../../../../src/api/client";
import { opDetails, opLabelKey } from "../../../../src/features/cashops/SyncStatus";
import { useKinetikTheme } from "../../../../src/lib/kinetik/tokens/theme";
import { Timeline, type TimelineEvent } from "../../../../src/components/kinetik/timeline";
import { FilterChips } from "../../../../src/components/kinetik/filter-chips";
import { NoticeBar } from "../../../../src/components/kinetik/notice-bar";
import { EmptyState } from "../../../../src/components/kinetik/empty-state";
import { StatusButton, type ButtonStatus } from "../../../../src/components/kinetik/status-button";
import { Card, Header, Screen, StatusPill, formatETB, useToast } from "../../../../src/components/mesob";
import { useT } from "../../../../src/i18n";

type ItemOutcome = "PENDING" | "SYNCING" | "APPLIED" | "REJECTED";
type Filter = "ALL" | "PENDING" | "APPLIED" | "REJECTED";

interface DisplayOp {
  op: QueuedOperation;
  outcome: ItemOutcome;
  error?: string;
}

function toDisplay(op: QueuedOperation): DisplayOp {
  return {
    op,
    outcome: op.status === "SYNCED" ? "APPLIED" : (op.status as ItemOutcome) || "PENDING",
    error: op.syncError,
  };
}

export function SyncProgressScreen(): ReactElement {
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const { colors } = useKinetikTheme();
  const [items, setItems] = useState<DisplayOp[]>(() => operationQueue.getAll().map(toDisplay));
  const [isSyncing, setIsSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("ALL");

  const refresh = useCallback(() => {
    setItems(operationQueue.getAll().map(toDisplay));
  }, []);

  const updateOutcome = (id: string, outcome: ItemOutcome, err?: string) => {
    setItems((prev) => prev.map((item) => (item.op.id === id ? { ...item, outcome, error: err } : item)));
  };

  const triggerSync = useCallback(async () => {
    const token = getAccessToken();
    if (!token) {
      setError(t("agent.syncNotSignedIn"));
      toast.show({ title: t("agent.syncTitle"), description: t("agent.syncNotSignedIn"), tone: "danger" });
      return;
    }
    const opsToSync = operationQueue.getPending();
    if (opsToSync.length === 0) return;

    setIsSyncing(true);
    setError(null);
    setItems(
      operationQueue.getAll().map((op) => ({
        op,
        outcome: op.status === "PENDING" ? ("SYNCING" as ItemOutcome) : toDisplay(op).outcome,
        error: op.syncError,
      })),
    );
    try {
      const result = await syncPendingOperations(token, (id, outcome, err) => {
        updateOutcome(id, outcome, err);
      });
      toast.show({
        title: t("agent.syncComplete"),
        description: t("agent.syncCounts", {
          pending: operationQueue.getPending().length,
          rejected: result.rejectedCount,
        }),
        tone: result.rejectedCount > 0 ? "warning" : "success",
      });
    } catch (e: unknown) {
      const msg = e instanceof Error && e.message ? e.message : t("agent.syncFailed");
      setError(msg);
      toast.show({ title: t("agent.syncTitle"), description: msg, tone: "danger" });
      refresh();
    } finally {
      setIsSyncing(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDiscardItem = (id: string) => {
    operationQueue.dismiss(id);
    setItems((prev) => prev.filter((item) => item.op.id !== id));
  };

  const handleRetryItem = async (id: string) => {
    operationQueue.resetToPending(id);
    refresh();
    await triggerSync();
  };

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  useEffect(() => {
    refresh();
    if (operationQueue.getPending().length > 0) {
      triggerSync();
    }
    // Auto-sync once on mount, as before.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const totalOps = items.length;
  const appliedCount = items.filter((i) => i.outcome === "APPLIED").length;
  const rejectedCount = items.filter((i) => i.outcome === "REJECTED").length;
  const pendingCount = items.filter((i) => i.outcome === "PENDING" || i.outcome === "SYNCING").length;

  const visible = items.filter((i) => {
    if (filter === "ALL") return true;
    if (filter === "PENDING") return i.outcome === "PENDING" || i.outcome === "SYNCING";
    return i.outcome === filter;
  });

  const outcomeLabel = (o: ItemOutcome) =>
    o === "APPLIED" ? t("agent.syncApplied")
    : o === "REJECTED" ? t("agent.syncRejected")
    : o === "SYNCING" ? t("agent.syncSyncing")
    : t("agent.syncQueued");

  const events: TimelineEvent[] = visible.map((item) => {
    const { msisdn, amountMinor } = opDetails(item.op);
    const description = [
      msisdn,
      amountMinor != null ? `ETB ${formatETB(amountMinor)}` : "",
      outcomeLabel(item.outcome),
    ].filter(Boolean).join(" · ");
    return {
      key: item.op.id,
      title: t(opLabelKey(item.op.type)),
      time: new Date(item.op.capturedAt).toLocaleString(),
      description,
      state: item.outcome === "APPLIED" ? "done" : item.outcome === "REJECTED" ? "upcoming" : "current",
      children: item.outcome === "REJECTED" ? (
        <View style={styles.rejectedBox}>
          {item.error ? (
            <Text style={[styles.errorText, { color: colors.danger }]}>
              {t("agent.syncServerError")}: {item.error}
            </Text>
          ) : null}
          <View style={styles.actionRow}>
            <Pressable
              onPress={() => handleRetryItem(item.op.id)}
              accessibilityRole="button"
              style={[styles.actionBtn, { backgroundColor: colors.emberSoft, borderColor: colors.border }]}
            >
              <Text style={[styles.actionText, { color: colors.ember }]}>{t("agent.syncRetry")}</Text>
            </Pressable>
            <Pressable
              onPress={() => handleDiscardItem(item.op.id)}
              accessibilityRole="button"
              style={[styles.actionBtn, { backgroundColor: colors.surfaceSunken, borderColor: colors.border }]}
            >
              <Text style={[styles.actionText, { color: colors.danger }]}>{t("agent.syncDiscard")}</Text>
            </Pressable>
          </View>
        </View>
      ) : undefined,
    };
  });

  const syncStatus: ButtonStatus = isSyncing ? "loading" : "idle";

  return (
    <Screen>
      <Header
        title={t("agent.syncTitle")}
        subtitle={t("agent.syncQueueSub")}
        onBack={() => router.back()}
      />
      <View style={styles.body}>
        <Card>
          <View style={styles.heroRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.heroLabel, { color: colors.textMuted }]}>
                {t("agent.syncQueueStatus").toUpperCase()}
              </Text>
              <Text style={[styles.heroTitle, { color: colors.text }]}>
                {isSyncing
                  ? t("agent.syncSyncingOps")
                  : pendingCount > 0
                    ? t("agent.syncPendingOps", { count: pendingCount })
                    : t("agent.allSynced")}
              </Text>
            </View>
            <StatusPill
              label={t("agent.syncCounts", { pending: pendingCount, rejected: rejectedCount })}
              tone={rejectedCount > 0 ? "danger" : pendingCount > 0 ? "warning" : "success"}
            />
          </View>
          <View style={styles.metricsRow}>
            <View style={styles.metric}>
              <Text style={[styles.metricVal, { color: colors.text }]}>{totalOps}</Text>
              <Text style={[styles.metricLabel, { color: colors.textMuted }]}>{t("agent.syncTotalOps")}</Text>
            </View>
            <View style={styles.metric}>
              <Text style={[styles.metricVal, { color: colors.success }]}>{appliedCount}</Text>
              <Text style={[styles.metricLabel, { color: colors.textMuted }]}>{t("agent.syncApplied")}</Text>
            </View>
            <View style={styles.metric}>
              <Text style={[styles.metricVal, { color: rejectedCount > 0 ? colors.danger : colors.textMuted }]}>
                {rejectedCount}
              </Text>
              <Text style={[styles.metricLabel, { color: colors.textMuted }]}>{t("agent.syncRejected")}</Text>
            </View>
          </View>
          <StatusButton
            status={syncStatus}
            disabled={isSyncing || pendingCount === 0}
            onPress={triggerSync}
            successLabel={t("common.done")}
            errorLabel={t("common.retry")}
            style={styles.syncCta}
          >
            {t("agent.syncNow")}
          </StatusButton>
        </Card>

        {error ? <NoticeBar messages={[{ text: error }]} tone="neutral" /> : null}

        {items.length > 0 ? (
          <FilterChips
            accessibilityLabel={t("agent.syncQueueStatus")}
            multiple={false}
            options={[
              { value: "ALL", label: t("agent.syncFilterAll"), count: totalOps },
              { value: "PENDING", label: t("agent.syncPending"), count: pendingCount },
              { value: "APPLIED", label: t("agent.syncApplied"), count: appliedCount },
              { value: "REJECTED", label: t("agent.syncRejected"), count: rejectedCount },
            ]}
            value={[filter]}
            onValueChange={(vals) => {
              const v = vals[vals.length - 1] as Filter | undefined;
              if (v) setFilter(v);
            }}
          />
        ) : null}

        {items.length === 0 ? (
          <EmptyState
            title={t("agent.syncAllTitle")}
            description={t("agent.syncEmptyText")}
            action={{ label: t("agent.syncReturn"), onPress: () => router.back() }}
          />
        ) : visible.length === 0 ? (
          <EmptyState title={t("agent.syncEmptyText")} />
        ) : (
          <Timeline events={events} playKey={filter} />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { gap: 14 },
  heroRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  heroLabel: { fontSize: 10.5, fontWeight: "800", letterSpacing: 0.8 },
  heroTitle: { fontSize: 19, fontWeight: "800", marginTop: 3 },
  metricsRow: { flexDirection: "row", marginTop: 16 },
  metric: { flex: 1, alignItems: "center" },
  metricVal: { fontSize: 17, fontWeight: "800" },
  metricLabel: { fontSize: 10.5, fontWeight: "700", marginTop: 2 },
  syncCta: { marginTop: 16 },
  rejectedBox: { marginTop: 8, gap: 10 },
  errorText: { fontSize: 12, fontWeight: "600", lineHeight: 17 },
  actionRow: { flexDirection: "row", gap: 8 },
  actionBtn: {
    flex: 1, alignItems: "center", borderRadius: 12, borderWidth: 1, paddingVertical: 9,
  },
  actionText: { fontSize: 12.5, fontWeight: "800" },
});
