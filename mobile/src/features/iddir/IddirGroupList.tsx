import React, { useCallback } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "../../api/client";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { Add01Icon, Shield01Icon, Notification03Icon } from "@hugeicons/core-free-icons";
import { useAuthStore } from "../../lib/authStore";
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

export function IddirGroupList({
  onSelect,
  onCreate,
  onPayPremium,
  onFileClaim,
}: IddirGroupListProps) {
  const router = useRouter();
  const { user } = useAuthStore();

  const {
    data,
    isLoading,
    isError,
    refetch,
  } = useQuery({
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

  const handleCreate = () => {
    if (onCreate) {
      onCreate();
    }
  };

  const ListHeader = () => {
    return (
      <>
        {/* Section title */}
        <View style={styles.sectionHeader}>
          <View style={styles.sectionTitleContainer}>
            <Text style={styles.sectionTitle}>
              Your active Iddir groups
            </Text>

            <Text style={styles.sectionSubtitle}>
              Manage your mutual aid funds and emergency coverage.
            </Text>
          </View>
        </View>

        {/* Group count */}
        {!isLoading && groups.length > 0 && (
          <View style={styles.groupCountRow}>
            <Text style={styles.groupCountText}>
              {groups.length === 1
                ? "1 active group"
                : `${groups.length} active groups`}
            </Text>
          </View>
        )}
      </>
    );
  };

  const EmptyState = () => {
    if (isLoading) {
      return (
        <View style={styles.loadingState}>
          <ActivityIndicator
            size="small"
            color="#D97706"
          />

          <Text style={styles.loadingText}>
            Loading your Iddir groups...
          </Text>
        </View>
      );
    }

    if (isError) {
      return (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIcon}>
            <HugeiconsIcon
              icon={Notification03Icon}
              size={24}
              color="#64748B"
            />
          </View>

          <Text style={styles.emptyTitle}>
            Couldn't load your groups
          </Text>

          <Text style={styles.emptyDescription}>
            Check your connection and try again.
          </Text>

          <Pressable
            style={styles.retryButton}
            onPress={() => refetch()}
          >
            <Text style={styles.retryButtonText}>
              Try Again
            </Text>
          </Pressable>
        </View>
      );
    }

    return (
      <View style={styles.emptyCard}>
        <View style={styles.emptyIcon}>
          <HugeiconsIcon
            icon={Shield01Icon}
            size={25}
            color="#D97706"
          />
        </View>

        <Text style={styles.emptyTitle}>
          No Iddir groups yet
        </Text>

        <Text style={styles.emptyDescription}>
          Create an Iddir group to provide social insurance and mutual assistance to your community.
        </Text>

        <View style={styles.emptyActions}>
          {onCreate && (
            <Pressable
              style={styles.emptyPrimaryButton}
              onPress={handleCreate}
            >
              <HugeiconsIcon
                icon={Add01Icon}
                size={17}
                color="#FFFFFF"
              />

              <Text style={styles.emptyPrimaryText}>
                Create Iddir
              </Text>
            </Pressable>
          )}
        </View>
      </View>
    );
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.listContent}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={isLoading}
          onRefresh={refetch}
          tintColor="#D97706"
        />
      }
    >
      <ListHeader />
      {groups.length === 0 ? (
        <EmptyState />
      ) : (
        groups.map((item, index) => {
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
              onFileClaim={
                onFileClaim
                  ? () => onFileClaim(item.group_id, item.name)
                  : undefined
              }
            />
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },

  listContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 125,
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    marginBottom: 15,
  },

  sectionTitleContainer: {
    flex: 1,
    paddingRight: 10,
  },

  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#334155",
  },

  sectionSubtitle: {
    fontSize: 12,
    color: "#94A3B8",
    marginTop: 4,
    lineHeight: 17,
  },

  groupCountRow: {
    marginBottom: 10,
  },

  groupCountText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#94A3B8",
  },

  loadingState: {
    alignItems: "center",
    paddingTop: 45,
  },

  loadingText: {
    marginTop: 10,
    fontSize: 13,
    color: "#64748B",
  },

  emptyCard: {
    backgroundColor: "#FFFBEB",
    borderWidth: 1,
    borderColor: "#FDE68A",
    borderRadius: 22,
    padding: 25,
    alignItems: "center",
    marginTop: 10,
  },

  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 20,
    backgroundColor: "#FEF3C7",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },

  emptyTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#78350F",
  },

  emptyDescription: {
    maxWidth: 290,
    textAlign: "center",
    fontSize: 13,
    lineHeight: 19,
    color: "#92400E",
    marginTop: 6,
  },

  retryButton: {
    marginTop: 17,
    height: 44,
    paddingHorizontal: 22,
    borderRadius: 14,
    backgroundColor: "#D97706",
    alignItems: "center",
    justifyContent: "center",
  },

  retryButtonText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },

  emptyActions: {
    width: "100%",
    marginTop: 18,
    gap: 8,
  },

  emptyPrimaryButton: {
    height: 46,
    borderRadius: 14,
    backgroundColor: "#D97706",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },

  emptyPrimaryText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
    marginLeft: 6,
  },
});
