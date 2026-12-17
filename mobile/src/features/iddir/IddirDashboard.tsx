/**
 * Iddir groups — reimagination.
 * Hero is a Donut of real coverage states (active / payment due / lapsed)
 * with total coverage in the middle. No search/filter stack.
 * Query preserved; selection now passes the full group row to detail
 * (previously only id + name, so detail showed empty amounts).
 */
import React, { useMemo } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "../../api/client";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { Shield01Icon } from "@hugeicons/core-free-icons";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { DonutChart } from "../../components/kinetik/donut-chart";
import { EmptyState } from "../../components/kinetik/empty-state";
import { Skeleton, SkeletonGroup } from "../../components/kinetik/skeleton-sweep";
import { Card, StatusPill, formatETB } from "../../components/mesob";
import { useT } from "../../i18n";
import { IddirGroupCard } from "./IddirGroupCard";
import type { IddirGroupData } from "./IddirGroupDetail";

interface IddirGroup {
  group_id: string;
  name: string;
  premium_minor: number;
  benefit_minor: number;
  frequency: string;
  coverage_status: string;
}

interface IddirDashboardProps {
  onCreateIddir: () => void;
  onSelectGroup: (group: IddirGroupData) => void;
}

export function IddirDashboard({ onCreateIddir, onSelectGroup }: IddirDashboardProps) {
  const t = useT();
  const { colors } = useKinetikTheme();

  const { data, isLoading, isError, refetch, isRefetching } = useQuery({
    queryKey: ["iddir-groups"],
    queryFn: () => apiFetch<{ data: IddirGroup[] }>("/iddir/groups"),
  });
  const groups = data?.data ?? [];

  const totalCoverageMinor = useMemo(
    () => groups.reduce((total, g) => total + (Number(g.benefit_minor) || 0), 0),
    [groups]
  );
  const activeGroupsCount = useMemo(
    () =>
      groups.filter((g) => g.coverage_status === "ACTIVE" || g.coverage_status === "FACILITATOR")
        .length,
    [groups]
  );
  const paymentDueCount = useMemo(
    () => groups.filter((g) => g.coverage_status === "PAYMENT_DUE").length,
    [groups]
  );
  const lapsedCount = useMemo(
    () => groups.filter((g) => g.coverage_status === "LAPSED").length,
    [groups]
  );

  if (isLoading && !isRefetching) {
    return (
      <View style={[styles.loadingWrap, { backgroundColor: colors.background }]}>
        <SkeletonGroup accessibilityLabel={t("common.loading")}>
          <View style={styles.skeletons}>
            <Skeleton height={230} radius={24} />
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} height={118} radius={20} />
            ))}
          </View>
        </SkeletonGroup>
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.azure} />
      }
    >
      {isError ? (
        <EmptyState
          title={t("groups.loadError")}
          description={t("groups.loadErrorText")}
          action={{ label: t("groups.retry"), onPress: () => refetch() }}
        />
      ) : groups.length === 0 ? (
        <EmptyState
          title={t("groups.noIddir")}
          description={t("groups.noIddirText")}
          icon={<HugeiconsIcon icon={Shield01Icon} size={22} color={colors.warning} strokeWidth={1.8} />}
          action={{ label: t("groups.createIddir"), onPress: onCreateIddir }}
        />
      ) : (
        <>
          <Card>
            <View style={styles.heroHead}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.heroLabel, { color: colors.warning }]}>
                  {t("groups.totalCoverage").toUpperCase()}
                </Text>
                <Text style={[styles.heroValue, { color: colors.text }]}>
                  ETB {formatETB(totalCoverageMinor, 0)}
                </Text>
              </View>
              <StatusPill
                label={t("groups.currentlyCovered", { count: activeGroupsCount })}
                tone="success"
              />
            </View>
            <View style={styles.donutWrap}>
              <DonutChart
                accessibilityLabel={t("groups.totalCoverage")}
                centerLabel={t("groups.yourGroups")}
                size={168}
                thickness={16}
                formatValue={(v) => String(v)}
                data={[
                  { label: t("groups.coverageActive"), value: activeGroupsCount, color: colors.azure },
                  { label: t("groups.paymentDue"), value: paymentDueCount, color: colors.warning },
                  { label: t("groups.lapsed"), value: lapsedCount, color: colors.danger },
                ].filter((s) => s.value > 0)}
              />
            </View>
          </Card>

          {groups.map((group, index) => (
            <IddirGroupCard
              key={group.group_id}
              item={group}
              index={index}
              onPress={() => onSelectGroup(group as unknown as IddirGroupData)}
            />
          ))}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 128, gap: 12 },
  loadingWrap: { flex: 1, paddingHorizontal: 20, paddingTop: 10 },
  skeletons: { gap: 14 },
  heroHead: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  heroLabel: { fontSize: 11, fontWeight: "800", letterSpacing: 1.6 },
  heroValue: { fontSize: 24, fontWeight: "800", letterSpacing: -0.5, marginTop: 3 },
  donutWrap: { alignItems: "center", marginTop: 14 },
});
