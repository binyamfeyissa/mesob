/** Iddir dashboard list — Kinetik Phase 2. Same query/filters as before. */
import React, { useMemo, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "../../api/client";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { Shield01Icon } from "@hugeicons/core-free-icons";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { EmptyState } from "../../components/kinetik/empty-state";
import { FilterChips } from "../../components/kinetik/filter-chips";
import { SearchMorph } from "../../components/kinetik/search-morph";
import { Skeleton, SkeletonGroup } from "../../components/kinetik/skeleton-sweep";
import { Card, StatusPill, TAB_BAR_CLEARANCE, formatETB } from "../../components/mesob";
import { useT } from "../../i18n";
import { IddirGroupCard } from "./IddirGroupCard";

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
  onSelectGroup: (groupId: string, groupName: string) => void;
}

const FILTERS = ["All", "Active", "Payment Due", "Lapsed"] as const;
type FilterType = (typeof FILTERS)[number];

export function IddirDashboard({ onCreateIddir, onSelectGroup }: IddirDashboardProps) {
  const t = useT();
  const { colors } = useKinetikTheme();
  const [activeTab, setActiveTab] = useState<FilterType>("All");
  const [query, setQuery] = useState("");

  const { data, isLoading, isError, refetch, isRefetching } = useQuery({
    queryKey: ["iddir-groups"],
    queryFn: () => apiFetch<{ data: IddirGroup[] }>("/iddir/groups"),
  });
  const groups = data?.data ?? [];

  const filteredGroups = useMemo(() => {
    const byTab = (() => {
      switch (activeTab) {
        case "Active":
          return groups.filter(
            (g) => g.coverage_status === "ACTIVE" || g.coverage_status === "FACILITATOR"
          );
        case "Payment Due":
          return groups.filter((g) => g.coverage_status === "PAYMENT_DUE");
        case "Lapsed":
          return groups.filter((g) => g.coverage_status === "LAPSED");
        case "All":
        default:
          return groups;
      }
    })();
    const q = query.trim().toLowerCase();
    return q ? byTab.filter((g) => g.name.toLowerCase().includes(q)) : byTab;
  }, [groups, activeTab, query]);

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

  const filterLabel = (f: FilterType) =>
    f === "All" ? t("groups.filterAll")
    : f === "Active" ? t("groups.filterActive")
    : f === "Payment Due" ? t("groups.filterDue")
    : t("groups.filterLapsed");
  const filterCount = (f: FilterType) =>
    f === "All" ? groups.length
    : f === "Active" ? activeGroupsCount
    : f === "Payment Due" ? paymentDueCount
    : lapsedCount;

  if (isLoading && !isRefetching) {
    return (
      <View style={[styles.loadingWrap, { backgroundColor: colors.background }]}>
        <SkeletonGroup accessibilityLabel={t("common.loading")}>
          <View style={styles.skeletons}>
            <Skeleton height={92} radius={20} />
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} height={132} radius={20} />
            ))}
          </View>
        </SkeletonGroup>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.azure} />
        }
      >
        <View>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{t("groups.yourIddir")}</Text>
          <Text style={[styles.sectionSub, { color: colors.textMuted }]}>{t("groups.yourIddirSub")}</Text>
        </View>

        <Card>
          <View style={styles.overviewRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.overviewLabel, { color: colors.textMuted }]}>{t("groups.yourGroups")}</Text>
              <Text style={[styles.overviewValue, { color: colors.text }]}>
                {t("groups.activeGroups", { count: groups.length })}
              </Text>
              <View style={styles.pillRow}>
                <StatusPill
                  label={t("groups.currentlyCovered", { count: activeGroupsCount })}
                  tone="success"
                />
              </View>
            </View>
            <View style={styles.coverageBlock}>
              <View style={[styles.coverageIcon, { backgroundColor: colors.azureSoft }]}>
                <HugeiconsIcon icon={Shield01Icon} size={16} color={colors.azure} strokeWidth={1.8} />
              </View>
              <Text style={[styles.overviewLabel, { color: colors.textMuted }]}>{t("groups.totalCoverage")}</Text>
              <Text style={[styles.coverageValue, { color: colors.text }]}>
                ETB {formatETB(totalCoverageMinor, 0)}
              </Text>
            </View>
          </View>
        </Card>

        <SearchMorph value={query} onChangeText={setQuery} placeholder={t("groups.search")} />
        <FilterChips
          accessibilityLabel={t("groups.filterAll")}
          value={[activeTab]}
          onValueChange={(v) => setActiveTab((v[v.length - 1] as FilterType) ?? "All")}
          options={FILTERS.map((f) => ({ value: f, label: filterLabel(f), count: filterCount(f) }))}
        />

        {isError ? (
          <EmptyState
            title={t("groups.loadError")}
            description={t("groups.loadErrorText")}
            action={{ label: t("groups.retry"), onPress: () => refetch() }}
          />
        ) : filteredGroups.length === 0 ? (
          groups.length === 0 && activeTab === "All" && !query ? (
            <EmptyState
              title={t("groups.noIddir")}
              description={t("groups.noIddirText")}
              icon={<HugeiconsIcon icon={Shield01Icon} size={22} color={colors.azure} strokeWidth={1.8} />}
              action={{ label: t("groups.createIddir"), onPress: onCreateIddir }}
            />
          ) : (
            <EmptyState title={t("groups.noFilterGroups")} description={t("groups.noFilterText")} />
          )
        ) : (
          filteredGroups.map((group, index) => (
            <IddirGroupCard
              key={group.group_id}
              item={group}
              index={index}
              onPress={() => onSelectGroup(group.group_id, group.name)}
            />
          ))
        )}
      </ScrollView>

    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: TAB_BAR_CLEARANCE + 40, gap: 12 },
  loadingWrap: { flex: 1, paddingHorizontal: 20, paddingTop: 8 },
  skeletons: { gap: 14 },
  sectionTitle: { fontSize: 17, fontWeight: "800", letterSpacing: -0.3 },
  sectionSub: { fontSize: 12.5, marginTop: 3, lineHeight: 17 },
  overviewRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  overviewLabel: { fontSize: 12, fontWeight: "700" },
  overviewValue: { fontSize: 19, fontWeight: "800", marginTop: 3, letterSpacing: -0.3 },
  pillRow: { flexDirection: "row", marginTop: 9 },
  coverageBlock: { alignItems: "flex-end", gap: 3 },
  coverageIcon: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  coverageValue: { fontSize: 16, fontWeight: "800" },
});
