/** Iddir groups list — Kinetik Phase 2. Same query/props as before. */
import React, { useCallback, useMemo, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "../../api/client";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { Add01Icon, Shield01Icon } from "@hugeicons/core-free-icons";
import { useAuthStore } from "../../lib/authStore";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { EmptyState } from "../../components/kinetik/empty-state";
import { FilterChips } from "../../components/kinetik/filter-chips";
import { SearchMorph } from "../../components/kinetik/search-morph";
import { Skeleton, SkeletonGroup } from "../../components/kinetik/skeleton-sweep";
import { StatusPill, TAB_BAR_CLEARANCE } from "../../components/mesob";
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
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<string[]>(["all"]);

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

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const f = filter[0] ?? "all";
    return groups.filter((g: any) => {
      if (q && !String(g.name ?? "").toLowerCase().includes(q)) return false;
      if (f === "all") return true;
      if (f === "active") return g.coverage_status === "ACTIVE" || g.coverage_status === "FACILITATOR";
      if (f === "due") return g.coverage_status === "PAYMENT_DUE";
      return g.coverage_status === "LAPSED";
    });
  }, [groups, query, filter]);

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
      <View>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>{t("groups.yourIddir")}</Text>
        <Text style={[styles.sectionSub, { color: colors.textMuted }]}>{t("groups.yourIddirSub")}</Text>
      </View>

      <SearchMorph value={query} onChangeText={setQuery} placeholder={t("groups.search")} />
      <FilterChips
        accessibilityLabel={t("groups.filterAll")}
        value={filter}
        onValueChange={(v) => setFilter(v.length ? [v[v.length - 1]!] : ["all"])}
        options={[
          { value: "all", label: t("groups.filterAll"), count: groups.length },
          { value: "active", label: t("groups.filterActive") },
          { value: "due", label: t("groups.filterDue") },
          { value: "lapsed", label: t("groups.filterLapsed") },
        ]}
      />

      {!isLoading && groups.length > 0 && (
        <View style={styles.countRow}>
          <StatusPill label={t("groups.activeGroups", { count: groups.length })} tone="success" />
        </View>
      )}

      {isLoading ? (
        <SkeletonGroup accessibilityLabel={t("common.loading")}>
          <View style={styles.skeletons}>
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} height={132} radius={20} />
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
          icon={<HugeiconsIcon icon={Shield01Icon} size={22} color={colors.azure} strokeWidth={1.8} />}
          action={onCreate ? { label: t("groups.createIddir"), onPress: onCreate } : undefined}
        />
      ) : visible.length === 0 ? (
        <EmptyState title={t("groups.noResults")} description={t("groups.noResultsText")} />
      ) : (
        visible.map((item, index) => {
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
        })
      )}

      {onCreate && groups.length > 0 && (
        <EmptyState
          title={t("groups.createIddir")}
          description={t("groups.iddirSub")}
          icon={<HugeiconsIcon icon={Add01Icon} size={22} color={colors.azure} strokeWidth={1.8} />}
          action={{ label: t("groups.createIddir"), onPress: onCreate }}
        />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: TAB_BAR_CLEARANCE + 40, gap: 12 },
  sectionTitle: { fontSize: 17, fontWeight: "800", letterSpacing: -0.3 },
  sectionSub: { fontSize: 12.5, marginTop: 3, lineHeight: 17 },
  countRow: { flexDirection: "row" },
  skeletons: { gap: 14 },
});
