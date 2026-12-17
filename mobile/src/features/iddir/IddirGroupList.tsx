/**
 * Iddir groups list (standalone / agent) — reimagination.
 * Same query and props; no search/filter stack, Donut coverage hero.
 */
import React, { useCallback, useMemo } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "../../api/client";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { Shield01Icon } from "@hugeicons/core-free-icons";
import { useAuthStore } from "../../lib/authStore";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { DonutChart } from "../../components/kinetik/donut-chart";
import { EmptyState } from "../../components/kinetik/empty-state";
import { Skeleton, SkeletonGroup } from "../../components/kinetik/skeleton-sweep";
import { Card, StatusPill, formatETB } from "../../components/mesob";
import { useT } from "../../i18n";
import { IddirGroupCard } from "./IddirGroupCard";
import type { IddirGroupData } from "./IddirGroupDetail";

export interface IddirGroup {
  group_id: string;
  name: string;
  premium_minor: number;
  benefit_minor: number;
  frequency: string;
  coverage_status: string;
}

async function fetchGroups(): Promise<{ data: IddirGroupData[] }> {
  return apiFetch("/iddir/groups");
}

function currentPeriod(): string {
  const now = new Date();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  return `${now.getFullYear()}-${mm}`;
}

interface IddirGroupListProps {
  onSelect?: (group: IddirGroupData) => void;
  onCreate?: () => void;
  onPayPremium?: (groupId: string, premiumMinor: number, period: string, groupName: string) => void;
  onFileClaim?: (groupId: string, groupName: string) => void;
}

export function IddirGroupList({ onSelect, onCreate, onPayPremium, onFileClaim }: IddirGroupListProps) {
  const t = useT();
  const { colors } = useKinetikTheme();
  const router = useRouter();
  const { user } = useAuthStore();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["iddir-groups"],
    queryFn: fetchGroups,
  });

  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch])
  );

  const groups = data?.data ?? [];
  const period = currentPeriod();

  const hero = useMemo(() => {
    let coverage = 0;
    let active = 0;
    let due = 0;
    let lapsed = 0;
    for (const g of groups as any[]) {
      coverage += Number(g.benefit_minor) || 0;
      if (g.coverage_status === "ACTIVE" || g.coverage_status === "FACILITATOR") active += 1;
      else if (g.coverage_status === "PAYMENT_DUE") due += 1;
      else if (g.coverage_status === "LAPSED") lapsed += 1;
    }
    return { coverage, active, due, lapsed };
  }, [groups]);

  const handleSelect = (item: IddirGroupData) => {
    if (onSelect) {
      onSelect(item);
      return;
    }
    router.push(`/(tabs)/community/iddir/${item.group_id}`);
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl refreshing={isLoading} onRefresh={refetch} tintColor={colors.azure} />
      }
    >
      {isLoading ? (
        <SkeletonGroup accessibilityLabel={t("common.loading")}>
          <View style={styles.skeletons}>
            <Skeleton height={230} radius={24} />
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} height={118} radius={20} />
            ))}
          </View>
        </SkeletonGroup>
      ) : isError ? (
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
          action={onCreate ? { label: t("groups.createIddir"), onPress: onCreate } : undefined}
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
                  ETB {formatETB(hero.coverage, 0)}
                </Text>
              </View>
              <StatusPill label={t("groups.currentlyCovered", { count: hero.active })} tone="success" />
            </View>
            <View style={styles.donutWrap}>
              <DonutChart
                accessibilityLabel={t("groups.totalCoverage")}
                centerLabel={t("groups.yourGroups")}
                size={168}
                thickness={16}
                formatValue={(v) => String(v)}
                data={[
                  { label: t("groups.coverageActive"), value: hero.active, color: colors.azure },
                  { label: t("groups.paymentDue"), value: hero.due, color: colors.warning },
                  { label: t("groups.lapsed"), value: hero.lapsed, color: colors.danger },
                ].filter((s) => s.value > 0)}
              />
            </View>
          </Card>

          {groups.map((item, index) => {
            const itemWithRole = item as any;
            const isLeader =
              itemWithRole.leader_id === user?.userId ||
              itemWithRole.role === "LEADER" ||
              itemWithRole.is_leader === true;
            return (
              <IddirGroupCard
                key={item.group_id}
                item={item}
                index={index}
                isLeader={isLeader}
                onPress={() => handleSelect(item)}
                onPayPremium={
                  onPayPremium
                    ? () => onPayPremium(item.group_id, item.premium_minor, period, item.name)
                    : undefined
                }
                onFileClaim={onFileClaim ? () => onFileClaim(item.group_id, item.name) : undefined}
              />
            );
          })}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 128, gap: 12 },
  skeletons: { gap: 14 },
  heroHead: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  heroLabel: { fontSize: 11, fontWeight: "800", letterSpacing: 1.6 },
  heroValue: { fontSize: 24, fontWeight: "800", letterSpacing: -0.5, marginTop: 3 },
  donutWrap: { alignItems: "center", marginTop: 14 },
});
