import React, { useState, useCallback } from "react";
import { ScrollView, View, Text, TouchableOpacity, StyleSheet, Image, RefreshControl } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { HugeiconsIcon } from "@hugeicons/react-native";
import type { IconSvgElement } from "@hugeicons/react-native";
import {
  ArrowDown01Icon,
  ArrowUp01Icon,
  UserAdd01Icon,
  ArrowReloadHorizontalIcon,
} from "@hugeicons/core-free-icons";
import { useQuery } from "@tanstack/react-query";
import { FloatHeroCard } from "../../../../src/features/cashops/FloatHeroCard";
import { SyncStatus } from "../../../../src/features/cashops/SyncStatus";
import { AgentHeader } from "../../../../src/components/AgentHeader";
import { apiFetch } from "../../../../src/api/client";
import { operationQueue } from "../../../../src/sync/queue";
import { colors } from "../../../../src/theme/tokens";

interface FloatData {
  agent_id: string;
  float_minor: number;
  float_limit_minor: number;
  status: string;
}

function ActionButton({
  label,
  subtitle,
  icon,
  onPress,
  color,
  bgColor,
  borderColor,
  badge,
}: {
  label: string;
  subtitle?: string;
  icon: IconSvgElement;
  onPress: () => void;
  color: string;
  bgColor: string;
  borderColor?: string;
  badge?: number;
}) {
  return (
    <TouchableOpacity
      style={[
        styles.actionBtn,
        {
          backgroundColor: bgColor,
          borderColor: borderColor || "rgba(0,0,0,0.06)",
        },
      ]}
      onPress={onPress}
      activeOpacity={0.8}
      accessibilityRole="button"
    >
      {/* Background Watermark Image */}
      <Image
        source={require("../../../../src/assets/images/mesob icon for light background.png")}
        style={styles.actionWatermark}
        resizeMode="contain"
      />

      <View style={styles.actionIconRow}>
        <View style={[styles.actionIconCircle, { backgroundColor: color + "18" }]}>
          <HugeiconsIcon icon={icon} size={20} color={color} strokeWidth={2.2} />
        </View>
        {badge != null && badge > 0 && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{badge > 9 ? "9+" : badge}</Text>
          </View>
        )}
      </View>

      <View style={styles.actionTextWrap}>
        <Text style={[styles.actionLabel, { color }]}>{label}</Text>
        {subtitle && <Text style={styles.actionSubtitle}>{subtitle}</Text>}
      </View>
    </TouchableOpacity>
  );
}

export function AgentHomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const pendingCount = operationQueue.getPending().length;

  const { data, refetch, isRefetching } = useQuery({
    queryKey: ["agent-float"],
    queryFn: (): Promise<{ data: FloatData }> => apiFetch("/agent/float"),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  });

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }, [refetch]);

  const d = data?.data;
  const floatMinor = d?.float_minor ?? 0;
  const limitMinor = d?.float_limit_minor ?? 0;
  const agentStatus = d?.status ?? "UNREGISTERED";

  const isLow = limitMinor > 0 && floatMinor / limitMinor < 0.2;

  return (
    <View style={styles.root}>
      {/* Top Header */}
      <AgentHeader title="Agent Dashboard" subtitle="Overview & Operations" />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: 110, paddingTop: 16 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing || isRefetching}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {/* Low-float warning */}
        {isLow && (
          <View style={styles.warningBanner}>
            <Text style={styles.warningText}>Float is low — request a top-up from your branch.</Text>
          </View>
        )}

        {/* Float Balance Card */}
        <View style={styles.cardContainer}>
          <FloatHeroCard
            floatMinor={floatMinor}
            limitMinor={limitMinor}
            agentStatus={agentStatus}
            isLoading={!data}
          />
        </View>

        {/* Quick Operations Grid */}
        <Text style={styles.sectionTitle}>QUICK OPERATIONS</Text>
        <View style={styles.actionsGrid}>
          <ActionButton
            label="Cash In"
            subtitle="Deposit Cash"
            icon={ArrowDown01Icon}
            color="#2453C5"
            bgColor="#F4F7FF"
            borderColor="#E4EDFF"
            onPress={() => router.push("/(tabs)/operations" as any)}
          />
          <ActionButton
            label="Cash Out"
            subtitle="Withdraw Cash"
            icon={ArrowUp01Icon}
            color="#D97706"
            bgColor="#FFF7ED"
            borderColor="#FFEDD5"
            onPress={() => router.push("/(tabs)/operations" as any)}
          />
          <ActionButton
            label="Onboard"
            subtitle="New Customer"
            icon={UserAdd01Icon}
            color="#059669"
            bgColor="#ECFDF5"
            borderColor="#D1FAE5"
            onPress={() => router.push("/(tabs)/onboard" as any)}
          />
          <ActionButton
            label="Sync"
            subtitle="Offline Queue"
            icon={ArrowReloadHorizontalIcon}
            color="#7C3AED"
            bgColor="#F5F3FF"
            borderColor="#DDD6FE"
            badge={pendingCount}
            onPress={() => router.push("/(tabs)/sync-progress" as any)}
          />
        </View>

        {/* Offline Queue Section */}
        <View style={styles.queueContainer}>
          <SyncStatus />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#F9FAFC" },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 20 },

  warningBanner: {
    backgroundColor: "#FEF2F2",
    borderRadius: 16,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  warningText: { fontSize: 13, color: "#DC2626", fontWeight: "600" },

  cardContainer: {
    marginBottom: 20,
  },

  sectionTitle: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.8,
    color: "#94A3B8",
    marginBottom: 10,
    marginLeft: 4,
  },

  actionsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 24,
  },

  actionBtn: {
    width: "48%",
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    position: "relative",
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2,
  },

  actionWatermark: {
    position: "absolute",
    right: -15,
    bottom: -15,
    width: 80,
    height: 80,
    opacity: 0.1,
    zIndex: 0,
    pointerEvents: "none",
  },

  actionIconRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
    zIndex: 1,
  },

  actionIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },

  badge: {
    backgroundColor: "#EF4444",
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  badgeText: { fontSize: 10, fontWeight: "800", color: "#FFFFFF" },

  actionTextWrap: {
    zIndex: 1,
  },
  actionLabel: {
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: -0.2,
  },
  actionSubtitle: {
    fontSize: 11,
    color: "#64748B",
    marginTop: 2,
  },

  queueContainer: {
    marginTop: 4,
  },
});
