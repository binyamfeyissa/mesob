/**
 * Agent float status — Kinetik Phase 3. Donut available vs used from real
 * /agent/float data; pending settlement shown only when the API returns it.
 * No settlement history dates exist in the API, so no calendar is faked.
 */
import { StyleSheet, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "../../api/client";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { DonutChart } from "../../components/kinetik/donut-chart";
import { NoticeBar } from "../../components/kinetik/notice-bar";
import { EmptyState } from "../../components/kinetik/empty-state";
import { Skeleton, SkeletonGroup } from "../../components/kinetik/skeleton-sweep";
import { Card, StatusPill, formatETB } from "../../components/mesob";
import { useT } from "../../i18n";
import { FloatHeroCard } from "./FloatHeroCard";

interface FloatData {
  agent_id: string;
  region_id: string;
  float_minor: number;
  float_limit_minor: number;
  pending_settlement_minor?: number;
  status: string; // ACTIVE | PENDING | SUSPENDED | UNREGISTERED
}

export function FloatStatus() {
  const t = useT();
  const { colors } = useKinetikTheme();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["agent-float"],
    queryFn: (): Promise<{ data: FloatData }> => apiFetch("/agent/float"),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  });

  const d = data?.data;
  const floatMinor = d?.float_minor ?? 0;
  const limitMinor = d?.float_limit_minor ?? 0;
  const pendingMinor = d?.pending_settlement_minor ?? 0;
  const usedMinor = Math.max(0, limitMinor - floatMinor);
  const agentStatus = d?.status ?? "UNREGISTERED";
  const pct = limitMinor > 0 ? Math.min(Math.round((floatMinor / limitMinor) * 100), 100) : 0;
  const isLow = limitMinor > 0 && pct < 20;

  if (isError && !d) {
    return (
      <EmptyState
        title={t("agent.floatLoadFailed")}
        action={{ label: t("common.retry"), onPress: () => refetch() }}
      />
    );
  }

  const rows: { label: string; value: string }[] = [
    { label: t("agent.available"), value: `ETB ${formatETB(floatMinor)}` },
    { label: t("agent.used"), value: `ETB ${formatETB(usedMinor)}` },
    { label: t("agent.floatPending"), value: `ETB ${formatETB(pendingMinor)}` },
    { label: t("agent.floatCeiling"), value: limitMinor > 0 ? `ETB ${formatETB(limitMinor, 0)}` : "—" },
  ];

  return (
    <View style={styles.wrap}>
      <FloatHeroCard
        floatMinor={floatMinor}
        limitMinor={limitMinor}
        agentStatus={agentStatus}
        isLoading={isLoading}
      />

      {isLow ? <NoticeBar messages={[{ text: t("agent.lowFloat") }]} /> : null}
      {pendingMinor > 0 ? (
        <NoticeBar
          tone="neutral"
          messages={[{ text: `${t("agent.floatPending")}: ETB ${formatETB(pendingMinor)}` }]}
        />
      ) : null}

      {isLoading ? (
        <SkeletonGroup accessibilityLabel={t("common.loading")}>
          <Skeleton width="100%" height={220} radius={20} />
        </SkeletonGroup>
      ) : limitMinor > 0 ? (
        <Card style={styles.donutCard}>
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
        </Card>
      ) : null}

      <Card>
        <View style={styles.row}>
          <Text style={[styles.rowLabel, { color: colors.textMuted }]}>{t("agent.floatAgentStatus")}</Text>
          <StatusPill
            label={agentStatus}
            tone={agentStatus === "ACTIVE" ? "success" : agentStatus === "SUSPENDED" ? "danger" : "warning"}
          />
        </View>
        <View style={styles.row}>
          <Text style={[styles.rowLabel, { color: colors.textMuted }]}>{t("agent.floatHealth")}</Text>
          <StatusPill
            label={isLow ? t("agent.floatLow") : t("agent.floatHealthy")}
            tone={isLow ? "danger" : "success"}
          />
        </View>
        {rows.map((r) => (
          <View key={r.label} style={styles.row}>
            <Text style={[styles.rowLabel, { color: colors.textMuted }]}>{r.label}</Text>
            <Text style={[styles.rowValue, { color: colors.text }]}>{r.value}</Text>
          </View>
        ))}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 14 },
  donutCard: { alignItems: "center", paddingVertical: 20 },
  row: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    paddingVertical: 8,
  },
  rowLabel: { fontSize: 13.5 },
  rowValue: { fontSize: 14, fontWeight: "800" },
});
