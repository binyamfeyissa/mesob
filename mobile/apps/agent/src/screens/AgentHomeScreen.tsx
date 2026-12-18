/**
 * Mesob agent home — Kinetik redesign Phase 1, gold-led.
 * Flip Ledger float card (Ripple Field, hide/show, limit + status on back),
 * quick ops, float Donut (available vs used, real /agent/float data),
 * offline sync status from the real operation queue. No fake data.
 */
import React, { useCallback, useState } from "react";
import { Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react-native";
import {
  ArrowDown01Icon, ArrowReloadHorizontalIcon, ArrowUp01Icon, EyeIcon,
  EyeOffIcon, UserAdd01Icon,
} from "@hugeicons/core-free-icons";
import { apiFetch } from "../../../../src/api/client";
import { operationQueue } from "../../../../src/sync/queue";
import { useKinetikTheme } from "../../../../src/lib/kinetik/tokens/theme";
import { FlipLedger } from "../../../../src/components/kinetik/flip-ledger";
import { RippleField } from "../../../../src/components/kinetik/ripple-field";
import { DonutChart } from "../../../../src/components/kinetik/donut-chart";
import { EmptyState } from "../../../../src/components/kinetik/empty-state";
import { Skeleton, SkeletonGroup } from "../../../../src/components/kinetik/skeleton-sweep";
import { NoticeBar } from "../../../../src/components/kinetik/notice-bar";
import { Header, Screen, SectionTitle, StatusPill, formatETB } from "../../../../src/components/mesob";
import { useT } from "../../../../src/i18n";

interface FloatData {
  agent_id: string;
  float_minor: number;
  float_limit_minor: number;
  status: string;
}

export function AgentHomeScreen() {
  const t = useT();
  const { colors } = useKinetikTheme();
  const router = useRouter();
  const [visible, setVisible] = useState(true);
  const [flipped, setFlipped] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const pendingCount = operationQueue.getPending().length;
  const rejectedCount = operationQueue.getAll().filter((o) => o.status === "REJECTED").length;

  const { data, refetch, isPending, isError } = useQuery({
    queryKey: ["agent-float"],
    queryFn: (): Promise<{ data: FloatData }> => apiFetch("/agent/float"),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  });
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }, [refetch]);

  const d = data?.data;
  const floatMinor = d?.float_minor ?? 0;
  const limitMinor = d?.float_limit_minor ?? 0;
  const usedMinor = Math.max(0, limitMinor - floatMinor);
  const agentStatus = d?.status ?? "UNREGISTERED";
  const isLow = limitMinor > 0 && floatMinor / limitMinor < 0.2;

  const ops: { label: string; sub: string; icon: IconSvgElement; route: string; badge?: number }[] = [
    { label: t("cashIn"), sub: t("agent.cashInSub"), icon: ArrowDown01Icon, route: "/(tabs)/operations" },
    { label: t("cashOut"), sub: t("agent.cashOutSub"), icon: ArrowUp01Icon, route: "/(tabs)/operations" },
    { label: t("agent.onboard"), sub: t("agent.onboardSub"), icon: UserAdd01Icon, route: "/(tabs)/onboard" },
    { label: t("agent.sync"), sub: t("agent.syncSub"), icon: ArrowReloadHorizontalIcon, route: "/(tabs)/sync-progress", badge: pendingCount },
  ];

  const face = (back: boolean) => (
    <RippleField accentColor={colors.ice} baseColor={colors.ember} style={[styles.card, { backgroundColor: colors.ember }]}>
      <View style={styles.cardInner}>
        {!back ? (
          <>
            <View style={styles.cardTop}>
              <Text style={[styles.cardLabel, { color: colors.onEmber }]}>{t("agent.float").toUpperCase()}</Text>
              <Pressable
                onPress={() => setVisible((v) => !v)}
                accessibilityRole="button"
                accessibilityLabel={visible ? t("home.hideBalance") : t("home.showBalance")}
                hitSlop={12}
                style={styles.eyeBtn}
              >
                <HugeiconsIcon icon={visible ? EyeIcon : EyeOffIcon} size={20} color={colors.onEmber} strokeWidth={1.8} />
              </Pressable>
            </View>
            {isPending ? (
              <SkeletonGroup accessibilityLabel={t("common.loading")}>
                <Skeleton width="58%" height={40} radius={12} />
              </SkeletonGroup>
            ) : (
              <Text style={[styles.balance, { color: colors.onEmber }]} numberOfLines={1} adjustsFontSizeToFit>
                {visible ? `ETB ${formatETB(floatMinor)}` : "ETB ••••••"}
              </Text>
            )}
            <Text style={[styles.cardHint, { color: colors.onEmber }]}>{t("home.tapToFlip")}</Text>
          </>
        ) : (
          <>
            <Text style={[styles.cardLabel, { color: colors.onEmber }]}>{t("agent.floatLimit").toUpperCase()}</Text>
            <Text style={[styles.balance, { color: colors.onEmber }]} numberOfLines={1} adjustsFontSizeToFit>
              {visible ? `ETB ${formatETB(limitMinor)}` : "ETB ••••••"}
            </Text>
            <View style={styles.backRow}>
              <Text style={[styles.cardHint, { color: colors.onEmber }]}>{t("agent.status")}</Text>
              <StatusPill label={agentStatus} tone={agentStatus === "ACTIVE" ? "success" : "warning"} />
            </View>
            {d?.agent_id ? (
              <Text style={[styles.agentId, { color: colors.onEmber }]} numberOfLines={1}>{d.agent_id}</Text>
            ) : null}
          </>
        )}
      </View>
    </RippleField>
  );

  return (
    <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.ember} colors={[colors.ember]} />}>
      <Header title={t("agent.dashboard")} subtitle={agentStatus} />
      {isLow ? <NoticeBar messages={[{ text: t("agent.lowFloat") }]} style={{ marginBottom: 14 }} /> : null}
      {isError ? (
        <NoticeBar messages={[{ text: "Float could not load. Pull to refresh." }]} style={{ marginBottom: 14 }} />
      ) : null}

      <FlipLedger
        front={face(false)}
        back={face(true)}
        flipped={flipped}
        onFlippedChange={setFlipped}
        accessibilityLabel={t("agent.float")}
        faceStyle={styles.face}
      />

      <SectionTitle title={t("agent.quickOps")} />
      <View style={styles.opsGrid}>
        {ops.map((op) => (
          <Pressable
            key={op.label}
            onPress={() => router.push(op.route as any)}
            accessibilityRole="button"
            accessibilityLabel={op.label}
            style={[styles.opCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <View style={styles.opTop}>
              <View style={[styles.opIcon, { backgroundColor: colors.emberSoft }]}>
                <HugeiconsIcon icon={op.icon} size={21} color={colors.ember} strokeWidth={2} />
              </View>
              {op.badge ? (
                <View style={[styles.badge, { backgroundColor: colors.danger }]}>
                  <Text style={styles.badgeText}>{op.badge > 9 ? "9+" : op.badge}</Text>
                </View>
              ) : null}
            </View>
            <Text style={[styles.opLabel, { color: colors.text }]}>{op.label}</Text>
            <Text style={[styles.opSub, { color: colors.textMuted }]}>{op.sub}</Text>
          </Pressable>
        ))}
      </View>

      {limitMinor > 0 ? (
        <>
          <SectionTitle title={t("agent.float")} />
          <View style={[styles.donutCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <DonutChart
              accessibilityLabel={t("agent.float")}
              centerLabel={t("agent.available")}
              size={190}
              formatValue={(v) => `ETB ${formatETB(v, 0)}`}
              data={[
                { label: t("agent.available"), value: floatMinor, color: colors.ember },
                { label: t("agent.used"), value: usedMinor, color: colors.ice },
              ]}
            />
          </View>
        </>
      ) : null}

      <SectionTitle title={t("agent.sync")} />
      {pendingCount === 0 && rejectedCount === 0 ? (
        <EmptyState title={t("agent.allSynced")} description={t("agent.syncSub")} />
      ) : (
        <Pressable
          onPress={() => router.push("/(tabs)/sync-progress" as any)}
          accessibilityRole="button"
          style={[styles.syncRow, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <HugeiconsIcon icon={ArrowReloadHorizontalIcon} size={21} color={colors.ember} strokeWidth={1.9} />
          <Text style={[styles.syncText, { color: colors.text }]}>
            {pendingCount} {t("agent.pendingSync")}
            {rejectedCount > 0 ? ` · ${rejectedCount} rejected` : ""}
          </Text>
        </Pressable>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  face: { padding: 0, backgroundColor: "transparent" },
  card: { borderRadius: 28, overflow: "hidden", minHeight: 196 },
  cardInner: { padding: 22, minHeight: 196, justifyContent: "space-between" },
  cardTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  cardLabel: { fontSize: 11.5, fontWeight: "800", letterSpacing: 1.1, opacity: 0.85 },
  eyeBtn: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.14)" },
  balance: { fontSize: 38, fontWeight: "800", letterSpacing: -0.8, marginTop: 14 },
  cardHint: { fontSize: 12, fontWeight: "600", opacity: 0.85, marginTop: 10 },
  backRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 14 },
  agentId: { fontSize: 12.5, fontWeight: "600", opacity: 0.85, marginTop: 10 },
  opsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  opCard: { width: "48%", flexGrow: 1, borderRadius: 20, borderWidth: 1, padding: 16 },
  opTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14 },
  opIcon: { width: 42, height: 42, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  badge: { borderRadius: 10, paddingHorizontal: 7, paddingVertical: 2 },
  badgeText: { fontSize: 10.5, fontWeight: "800", color: "#FFFFFF" },
  opLabel: { fontSize: 15.5, fontWeight: "800" },
  opSub: { fontSize: 12.5, marginTop: 2 },
  donutCard: { borderRadius: 22, borderWidth: 1, padding: 18, alignItems: "center" },
  syncRow: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 18, borderWidth: 1, padding: 16 },
  syncText: { fontSize: 14.5, fontWeight: "700", flex: 1 },
});
