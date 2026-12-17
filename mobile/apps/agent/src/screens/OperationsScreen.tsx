/**
 * Agent operations hub — Kinetik Phase 3, decluttered MesobRows:
 * cash in / cash out / onboard (in-place forms, as before) plus float,
 * withdraw and sync routes. Float summary uses the real /agent/float query.
 */
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowDown01Icon, ArrowReloadHorizontalIcon, ArrowUp01Icon, Coins01Icon,
  Notification01Icon, UserAdd01Icon, Wallet01Icon,
} from "@hugeicons/core-free-icons";
import { apiFetch } from "../../../../src/api/client";
import { operationQueue } from "../../../../src/sync/queue";
import { CashInForm } from "../../../../src/features/cashops/CashInForm";
import { CashOutForm } from "../../../../src/features/cashops/CashOutForm";
import { OnboardForm } from "../../../../src/features/cashops/OnboardForm";
import { useKinetikTheme } from "../../../../src/lib/kinetik/tokens/theme";
import { NoticeBar } from "../../../../src/components/kinetik/notice-bar";
import { Skeleton, SkeletonGroup } from "../../../../src/components/kinetik/skeleton-sweep";
import {
  Card, Header, IconButton, MesobRow, Screen, StatusPill, formatETB,
} from "../../../../src/components/mesob";
import { useT } from "../../../../src/i18n";

type OpMode = "hub" | "cashin" | "cashout" | "onboard";

interface FloatData {
  agent_id: string;
  float_minor: number;
  float_limit_minor: number;
  status: string;
}

export function OperationsScreen() {
  const t = useT();
  const router = useRouter();
  const { colors } = useKinetikTheme();
  const [mode, setMode] = useState<OpMode>("hub");
  const pendingCount = operationQueue.getPending().length;

  const { data, isLoading } = useQuery({
    queryKey: ["agent-float"],
    queryFn: (): Promise<{ data: FloatData }> => apiFetch("/agent/float"),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  });
  const d = data?.data;
  const floatMinor = d?.float_minor ?? 0;
  const limitMinor = d?.float_limit_minor ?? 0;
  const isLow = limitMinor > 0 && floatMinor / limitMinor < 0.2;

  const notificationsBtn = (
    <IconButton
      icon={Notification01Icon}
      label={t("home.notifications")}
      onPress={() => router.push("/notifications" as never)}
    />
  );

  if (mode !== "hub") {
    const title =
      mode === "cashin" ? t("agent.opsCashInTitle")
      : mode === "cashout" ? t("agent.opsCashOutTitle")
      : t("agent.opsOnboardTitle");
    const subtitle =
      mode === "cashin" ? t("agent.opsCashInDesc")
      : mode === "cashout" ? t("agent.opsCashOutDesc")
      : t("agent.opsOnboardDesc");
    return (
      <Screen>
        <Header title={title} subtitle={subtitle} onBack={() => setMode("hub")} right={notificationsBtn} />
        {mode === "cashin" ? <CashInForm /> : null}
        {mode === "cashout" ? <CashOutForm /> : null}
        {mode === "onboard" ? <OnboardForm /> : null}
      </Screen>
    );
  }

  return (
    <Screen>
      <Header title={t("agent.opsTitle")} subtitle={t("agent.opsSub")} right={notificationsBtn} />

      <Card style={styles.floatCard}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.floatLabel, { color: colors.textMuted }]}>
            {t("agent.float").toUpperCase()}
          </Text>
          {isLoading ? (
            <SkeletonGroup accessibilityLabel={t("common.loading")}>
              <Skeleton width="55%" height={30} radius={10} />
            </SkeletonGroup>
          ) : (
            <Text style={[styles.floatAmount, { color: colors.text }]}>
              ETB {formatETB(floatMinor)}
            </Text>
          )}
          <Text style={[styles.floatSub, { color: colors.textMuted }]}>
            {t("agent.floatCeiling")}: {limitMinor > 0 ? `ETB ${formatETB(limitMinor, 0)}` : "—"}
          </Text>
        </View>
        {d?.status ? (
          <StatusPill
            label={d.status}
            tone={d.status === "ACTIVE" ? "success" : d.status === "SUSPENDED" ? "danger" : "warning"}
          />
        ) : null}
      </Card>

      {isLow ? <NoticeBar messages={[{ text: t("agent.lowFloat") }]} style={styles.notice} /> : null}

      <View style={styles.rows}>
        <MesobRow
          icon={ArrowDown01Icon}
          iconColor={colors.ember}
          iconBg={colors.emberSoft}
          title={t("agent.opsCashInTitle")}
          subtitle={t("agent.opsCashInDesc")}
          onPress={() => setMode("cashin")}
        />
        <MesobRow
          icon={ArrowUp01Icon}
          iconColor={colors.ember}
          iconBg={colors.emberSoft}
          title={t("agent.opsCashOutTitle")}
          subtitle={t("agent.opsCashOutDesc")}
          onPress={() => setMode("cashout")}
        />
        <MesobRow
          icon={UserAdd01Icon}
          iconColor={colors.ember}
          iconBg={colors.emberSoft}
          title={t("agent.opsOnboardTitle")}
          subtitle={t("agent.opsOnboardDesc")}
          onPress={() => setMode("onboard")}
        />
        <MesobRow
          icon={Wallet01Icon}
          iconColor={colors.ember}
          iconBg={colors.emberSoft}
          title={t("agent.floatTitle")}
          subtitle={t("agent.opsFloatDesc")}
          onPress={() => router.push("/(tabs)/float" as never)}
        />
        <MesobRow
          icon={Coins01Icon}
          iconColor={colors.ember}
          iconBg={colors.emberSoft}
          title={t("agent.opsWithdraw")}
          subtitle={t("agent.opsWithdrawDesc")}
          onPress={() => router.push("/(tabs)/withdraw" as never)}
        />
        <MesobRow
          icon={ArrowReloadHorizontalIcon}
          iconColor={colors.ember}
          iconBg={colors.emberSoft}
          title={t("agent.sync")}
          subtitle={t("agent.opsSyncDesc")}
          trailing={
            pendingCount > 0 ? (
              <StatusPill label={t("agent.syncPendingOps", { count: pendingCount })} tone="warning" />
            ) : undefined
          }
          onPress={() => router.push("/(tabs)/sync-progress" as never)}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  floatCard: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 14 },
  floatLabel: { fontSize: 11, fontWeight: "800", letterSpacing: 1 },
  floatAmount: { fontSize: 26, fontWeight: "800", letterSpacing: -0.5, marginTop: 4 },
  floatSub: { fontSize: 12.5, marginTop: 2 },
  notice: { marginBottom: 14 },
  rows: { gap: 10 },
});
