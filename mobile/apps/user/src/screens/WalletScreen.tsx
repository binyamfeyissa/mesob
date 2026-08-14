import React, { useState, useCallback } from "react";
import { ScrollView, View, Text, TouchableOpacity, StyleSheet, Dimensions, Image, RefreshControl } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HugeiconsIcon } from "@hugeicons/react-native";
import {
  HelpCircleIcon,
  UserGroupIcon,
  Shield01Icon,
  Coins01Icon,
  Notification01Icon,
} from "@hugeicons/core-free-icons";
import { BalanceCard } from "../../../../src/features/wallet/BalanceCard";
import { IqubGroupCard } from "../../../../src/features/iqub/IqubGroupCard";
import { TransactionList } from "../../../../src/features/wallet/TransactionList";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "../../../../src/api/client";
import { useUnreadNotificationsCount } from "../../../../src/api/notification";
import { useAuthStore } from "../../../../src/lib/authStore";
import { colors, spacing, shadow } from "../../../../src/theme/tokens";
import { useNav } from "../navigation/NavContext";
import { useRouter } from "expo-router";

function ActionButton({
  label,
  subtitle,
  onPress,
  color,
  bgColor,
  borderColor,
}: {
  label: string;
  subtitle?: string;
  onPress: () => void;
  color: string;
  bgColor: string;
  borderColor?: string;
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
    >
      {/* Background Watermark Image */}
      <Image
        source={require("../../assets/images/mesob icon for light background.png")}
        style={styles.actionWatermark}
        resizeMode="contain"
      />

      <View style={styles.actionTextWrap}>
        <Text style={[styles.actionLabel, { color }]}>{label}</Text>
        {subtitle && <Text style={styles.actionSubtitle}>{subtitle}</Text>}
      </View>
    </TouchableOpacity>
  );
}

export function WalletScreen() {
  const { user } = useAuthStore();
  const { push: pushSubScreen } = useNav();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();

  const { data: unreadData } = useUnreadNotificationsCount();
  const unreadCount = unreadData?.data?.count || 0;

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["iqub-groups"],
    queryFn: () => apiFetch<{ data: any[] }>("/iqub/groups"),
  });
  const groups = data?.data ?? [];

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    const accountId = user?.walletAccountId ?? "";
    await Promise.all([
      refetch(),
      queryClient.refetchQueries({ queryKey: ["balance"] }),
      queryClient.refetchQueries({ queryKey: ["entries", accountId] }),
    ]);
    setRefreshing(false);
  }, [refetch, queryClient, user?.walletAccountId]);

  return (
    <View style={styles.root}>
      {/* Header - Fixed at Top */}
      <View style={[styles.header, { paddingTop: insets.top + 12, paddingHorizontal: 20, backgroundColor: "#F9FAFC", zIndex: 10 }]}>
        <View style={styles.headerLeft}>
          <View style={styles.avatar}>
            <Image 
              source={{ uri: "https://i.pravatar.cc/150?img=47" }} 
              style={styles.avatarImage} 
            />
          </View>
          <Text style={styles.greeting}>Hello, Selam</Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <TouchableOpacity style={styles.menuBtn} onPress={() => pushSubScreen("notifications")}>
            <HugeiconsIcon icon={Notification01Icon} size={24} color={colors.text} strokeWidth={1.5} />
            {unreadCount > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{unreadCount}</Text>
              </View>
            )}
          </TouchableOpacity>
          <TouchableOpacity style={[styles.menuBtn, { marginLeft: 8 }]} onPress={() => router.push("/help")}>
            <HugeiconsIcon icon={HelpCircleIcon} size={24} color={colors.text} strokeWidth={1.5} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: 100, paddingTop: 16 }]}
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
        {/* Welcome Text */}
        <View style={styles.welcomeSection}>
          <Text style={styles.welcomeTitle}>Welcome back!</Text>
          <Text style={styles.welcomeSubtitle}>Here's what's happening</Text>
        </View>

        {/* Balance Card */}
        <View style={styles.cardContainer}>
          <BalanceCard
            onAddMoney={() => pushSubScreen("merchant")}
            onWithdrawMoney={() => pushSubScreen("send-money")}
          />
        </View>

        {/* Quick Actions */}
        <View style={styles.actionsGrid}>
          <ActionButton 
            label="Iqub" 
            subtitle="Savings Pool"
            color="#2453C5" 
            bgColor="#F4F7FF" 
            borderColor="#E4EDFF"
            onPress={() => router.push("/community")} 
          />
          <ActionButton 
            label="Iddir" 
            subtitle="Protection"
            color="#D97706" 
            bgColor="#FFF7ED" 
            borderColor="#FFEDD5"
            onPress={() => router.push("/community")} 
          />
          <ActionButton 
            label="Loan" 
            subtitle="Instant Credit"
            color="#059669" 
            bgColor="#ECFDF5" 
            borderColor="#D1FAE5"
            onPress={() => router.push("/loans")} 
          />
        </View>

        {/* My Groups */}
        <View style={styles.transactionsSection}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>My Groups</Text>
            <TouchableOpacity onPress={() => router.push("/community")}>
              <Text style={styles.seeAll}>See all</Text>
            </TouchableOpacity>
          </View>
          
          <View style={{ paddingBottom: 20 }}>
            {isLoading ? (
              <Text style={{ textAlign: "center", color: "#6B7280", marginTop: 20 }}>Loading groups...</Text>
            ) : groups.length === 0 ? (
              <Text style={{ textAlign: "center", color: "#6B7280", marginTop: 20 }}>You haven't joined any groups yet.</Text>
            ) : (
              groups.map((item: any, index: number) => {
                const isLeader = item.leader_id === user?.userId || item.role === "LEADER" || item.is_leader;
                return (
                  <IqubGroupCard
                    key={item.group_id}
                    item={item}
                    index={index}
                    isLeader={isLeader}
                    onPress={() => router.push("/community")}
                  />
                );
              })
            )}
          </View>
        </View>

        {/* Recent Transactions */}
        <View style={[styles.transactionsSection, { marginTop: 8 }]}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recent Transactions</Text>
            <TouchableOpacity onPress={() => router.push("/(tabs)/transactions")}>
              <Text style={styles.seeAll}>See all</Text>
            </TouchableOpacity>
          </View>
          <TransactionList limit={5} onPressItem={() => router.push("/(tabs)/transactions")} />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#F9FAFC" },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 20 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(0,0,0,0.05)",
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  menuBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#FFF",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  greeting: {
    fontSize: 18,
    fontWeight: "500",
    color: colors.text,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: "hidden",
    backgroundColor: "#E5E7EB",
  },
  avatarImage: {
    width: "100%",
    height: "100%",
  },
  welcomeSection: {
    marginBottom: 24,
  },
  welcomeTitle: {
    fontSize: 28,
    fontWeight: "800",
    color: colors.text,
    marginBottom: 4,
    letterSpacing: -0.5,
  },
  welcomeSubtitle: {
    fontSize: 15,
    color: colors.textSecondary,
  },
  cardContainer: {
    marginBottom: 24,
  },
  actionsGrid: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 32,
    marginHorizontal: -4,
  },
  actionBtn: {
    position: "relative",
    overflow: "hidden",
    alignItems: "flex-start",
    justifyContent: "center",
    borderRadius: 20,
    flex: 1,
    marginHorizontal: 4,
    height: 82,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 14,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
  },
  actionWatermark: {
    position: "absolute",
    right: -12,
    bottom: -12,
    width: 76,
    height: 76,
    opacity: 0.22,
    zIndex: 0,
    pointerEvents: "none",
  },
  actionTextWrap: {
    alignItems: "flex-start",
    zIndex: 1,
  },
  actionLabel: {
    fontSize: 15,
    fontWeight: "800",
  },
  actionSubtitle: {
    fontSize: 9,
    fontWeight: "600",
    color: "#64748B",
    marginTop: 2,
  },
  transactionsSection: {
    marginBottom: 20,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.text,
  },
  seeAll: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.primary,
  },
  badge: {
    position: "absolute",
    top: -4,
    right: -4,
    backgroundColor: "#EF4444",
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: {
    color: "#fff",
    fontSize: 10,
    fontWeight: "bold",
    paddingHorizontal: 4,
  },
});

