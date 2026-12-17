/**
 * Offline queue status — Kinetik Phase 3. Queue reads/writes preserved:
 * retry = resetToPending, dismiss = dismiss (confirm via PopDialog),
 * Sync Now routes to the sync-progress screen which runs the sync engine.
 */
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { HugeiconsIcon } from "@hugeicons/react-native";
import {
  ArrowReloadHorizontalIcon, ArrowUp01Icon, ArrowDown01Icon, UserAdd01Icon,
} from "@hugeicons/core-free-icons";
import { operationQueue, type QueuedOperation } from "../../sync/queue";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { NoticeBar } from "../../components/kinetik/notice-bar";
import { EmptyState } from "../../components/kinetik/empty-state";
import { SwipeRow } from "../../components/kinetik/swipe-row";
import { PopDialog } from "../../components/kinetik/pop-dialog";
import { MesobRow, StatusPill, formatETB, useToast } from "../../components/mesob";
import { useT } from "../../i18n";

export function opLabelKey(type: string): string {
  if (type === "CASH_IN") return "agent.opCashIn";
  if (type === "CASH_OUT") return "agent.opCashOut";
  if (type === "ONBOARD") return "agent.opOnboard";
  return "agent.opOther";
}

export function opDetails(op: QueuedOperation): { msisdn: string; amountMinor: number | null } {
  const payload = op.payload as Record<string, unknown>;
  const msisdn = String(payload.user_msisdn || payload.customer_msisdn || payload.msisdn || "");
  const amount = typeof payload.amount_minor === "number" ? payload.amount_minor : null;
  return { msisdn, amountMinor: amount };
}

export function SyncStatus() {
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const { colors } = useKinetikTheme();
  const [ops, setOps] = useState<QueuedOperation[]>(() => operationQueue.getAll());
  const [dismissId, setDismissId] = useState<string | null>(null);

  const refresh = useCallback(() => setOps([...operationQueue.getAll()]), []);
  useFocusEffect(refresh);

  const activeOps = ops.filter((o) => o.status !== "SYNCED");
  const pendingCount = ops.filter((o) => o.status === "PENDING").length;
  const rejectedCount = ops.filter((o) => o.status === "REJECTED").length;

  const handleRetry = (id: string) => {
    operationQueue.resetToPending(id);
    refresh();
    toast.show({ title: t("agent.syncRetry"), description: t("agent.syncQueueSub"), tone: "neutral" });
  };

  const handleDismiss = () => {
    if (dismissId) operationQueue.dismiss(dismissId);
    setDismissId(null);
    refresh();
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.headRow}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: colors.text }]}>{t("agent.syncTitle")}</Text>
          <Text style={[styles.sub, { color: colors.textMuted }]}>
            {activeOps.length > 0
              ? t("agent.syncCounts", { pending: pendingCount, rejected: rejectedCount })
              : t("agent.syncAllSettled")}
          </Text>
        </View>
        {activeOps.length > 0 ? (
          <Pressable
            onPress={() => router.push("/(tabs)/sync-progress" as never)}
            accessibilityRole="button"
            style={[styles.syncBtn, { backgroundColor: colors.ember }]}
          >
            <HugeiconsIcon icon={ArrowReloadHorizontalIcon} size={15} color={colors.onEmber} strokeWidth={2} />
            <Text style={[styles.syncBtnText, { color: colors.onEmber }]}>{t("agent.syncNow")}</Text>
          </Pressable>
        ) : null}
      </View>

      {activeOps.length === 0 ? (
        <EmptyState title={t("agent.allSynced")} description={t("agent.syncEmptyText")} />
      ) : (
        <>
          <NoticeBar
            messages={[{ text: t("agent.syncCounts", { pending: pendingCount, rejected: rejectedCount }) }]}
          />
          {activeOps.map((item) => {
            const { msisdn, amountMinor } = opDetails(item);
            const label = t(opLabelKey(item.type));
            const subtitle = [
              msisdn,
              amountMinor != null ? `ETB ${formatETB(amountMinor)}` : "",
              new Date(item.capturedAt).toLocaleString(),
            ].filter(Boolean).join(" · ");
            const row = (
              <View>
              <MesobRow
                icon={item.type === "CASH_IN" ? ArrowDown01Icon : item.type === "CASH_OUT" ? ArrowUp01Icon : UserAdd01Icon}
                iconColor={colors.ember}
                iconBg={colors.emberSoft}
                title={label}
                subtitle={subtitle}
                trailing={
                  <StatusPill
                    label={item.status === "REJECTED" ? t("agent.syncRejected") : t("agent.syncPending")}
                    tone={item.status === "REJECTED" ? "danger" : "warning"}
                  />
                }
              />
              {item.syncError ? (
                <Text style={[styles.errorText, { color: colors.danger }]}>{item.syncError}</Text>
              ) : null}
              </View>
            );
            return item.status === "REJECTED" ? (
              <SwipeRow
                key={item.id}
                accessibilityLabel={label}
                leading={{
                  key: "retry",
                  label: t("agent.syncRetry"),
                  tone: "success",
                  onPress: () => handleRetry(item.id),
                }}
                trailing={[{
                  key: "dismiss",
                  label: t("agent.syncDismiss"),
                  tone: "danger",
                  onPress: () => setDismissId(item.id),
                }]}
              >
                {row}
              </SwipeRow>
            ) : (
              <View key={item.id}>{row}</View>
            );
          })}
        </>
      )}

      <PopDialog
        visible={dismissId !== null}
        onClose={() => setDismissId(null)}
        title={t("agent.syncDismissTitle")}
        message={t("agent.syncDismissText")}
        actions={[
          { label: t("common.cancel"), onPress: () => setDismissId(null) },
          { label: t("agent.syncDismiss"), tone: "danger", onPress: handleDismiss },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  headRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  title: { fontSize: 16, fontWeight: "800" },
  sub: { fontSize: 12, marginTop: 2 },
  syncBtn: {
    flexDirection: "row", alignItems: "center", gap: 6,
    borderRadius: 999, paddingHorizontal: 14, height: 38,
  },
  syncBtnText: { fontSize: 12.5, fontWeight: "800" },
  errorText: { fontSize: 11.5, fontWeight: "600", marginTop: 6, paddingHorizontal: 4 },
});
