import { ScrollView, View, Text, TouchableOpacity, StyleSheet, Dimensions, Image } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HugeiconsIcon } from "@hugeicons/react-native";
import {
  HelpCircleIcon,
  UserGroupIcon,
  Shield01Icon,
  Coins01Icon,
} from "@hugeicons/core-free-icons";
import { BalanceCard } from "../../../../src/features/wallet/BalanceCard";
import { IqubGroupCard } from "../../../../src/features/iqub/IqubGroupCard";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "../../../../src/api/client";
import { useAuthStore } from "../../../../src/lib/authStore";
import { colors, spacing, shadow } from "../../../../src/theme/tokens";
import { useNav } from "../navigation/NavContext";
import { useRouter } from "expo-router";

function ActionButton({ icon, label, onPress, color, bgColor }: any) {
  return (
    <TouchableOpacity style={[styles.actionBtn, { backgroundColor: bgColor }]} onPress={onPress}>
      <View style={[styles.actionIconWrapper, { backgroundColor: color }]}>
        <HugeiconsIcon icon={icon} size={24} color="#FFF" strokeWidth={2} />
      </View>
      <Text style={styles.actionLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

export function WalletScreen() {
  const { user } = useAuthStore();
  const { push: pushSubScreen } = useNav();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const { data, isLoading } = useQuery({
    queryKey: ["iqub-groups"],
    queryFn: () => apiFetch<{ data: any[] }>("/iqub/groups"),
  });
  const groups = data?.data ?? [];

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
        <TouchableOpacity style={styles.menuBtn} onPress={() => router.push("/help")}>
          <HugeiconsIcon icon={HelpCircleIcon} size={24} color={colors.text} strokeWidth={1.5} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: 100, paddingTop: 16 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Welcome Text */}
        <View style={styles.welcomeSection}>
          <Text style={styles.welcomeTitle}>Welcome back!</Text>
          <Text style={styles.welcomeSubtitle}>Here's what's happening</Text>
        </View>

        {/* Balance Card */}
        <View style={styles.cardContainer}>
          <BalanceCard onAddMoney={() => pushSubScreen("merchant")} />
        </View>

        {/* Quick Actions */}
        <View style={styles.actionsGrid}>
          <ActionButton 
            icon={UserGroupIcon} 
            label="Iqub" 
            color="#1B4FDE" 
            bgColor="#F0F4FF" 
            onPress={() => router.push("/community")} 
          />
          <ActionButton 
            icon={Shield01Icon} 
            label="Idiir" 
            color="#D97706" 
            bgColor="#FFF8F0" 
            onPress={() => router.push("/community")} 
          />
          <ActionButton 
            icon={Coins01Icon} 
            label="Loan" 
            color="#059669" 
            bgColor="#ECFDF5" 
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
    marginHorizontal: -6,
  },
  actionBtn: {
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 20,
    flex: 1,
    marginHorizontal: 6,
    height: 104,
  },
  actionIconWrapper: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  actionLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "#111827",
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
});

