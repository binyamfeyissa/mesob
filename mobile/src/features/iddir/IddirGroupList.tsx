/**
 * Iddir groups list — Agenda-style cards, no hero, no search/filter stack.
 * Same query and props as before.
 */
import React, { useCallback } from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "../../api/client";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { Shield01Icon } from "@hugeicons/core-free-icons";
import { useAuthStore } from "../../lib/authStore";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { EmptyState } from "../../components/kinetik/empty-state";
import { Skeleton, SkeletonGroup } from "../../components/kinetik/skeleton-sweep";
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
            <Skeleton height={156} radius={24} />
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} height={156} radius={24} />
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
  content: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 200, gap: 12 },
  skeletons: { gap: 14 },
});
