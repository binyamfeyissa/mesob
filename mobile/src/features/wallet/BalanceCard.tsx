import { useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet, Image } from "react-native";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { Add01Icon, EyeIcon, EyeOffIcon } from "@hugeicons/core-free-icons";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "../../api/client";
import { useAuthStore } from "../../lib/authStore";
import { colors, spacing, radius, shadow } from "../../theme/tokens";

interface BalanceResponse {
  data: { account_id: string; balance_minor: number; currency: string; as_of: string };
}

interface BalanceCardProps {
  onAddMoney?: () => void;
}

export function BalanceCard({ onAddMoney }: BalanceCardProps) {
  const { user } = useAuthStore();
  const [balanceVisible, setBalanceVisible] = useState(true);

  const { data } = useQuery<BalanceResponse>({
    queryKey: ["balance", user?.walletAccountId],
    queryFn: () => apiFetch(`/ledger/accounts/${user?.walletAccountId}/balance`),
    enabled: !!user?.walletAccountId,
    refetchInterval: 60_000,
  });

  const balance = data?.data?.balance_minor ?? 0;
  const formatted = (balance / 100).toLocaleString("en-ET", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const [whole, decimal] = formatted.split(".");

  return (
    <View style={styles.card}>
      {/* Background Image */}
      <Image 
        source={require("../../../apps/user/assets/images/girl white.png")}
        style={styles.patternImage}
        resizeMode="contain"
      />

      <View style={styles.headerRow}>
        <Text style={styles.label}>Total Wallet Balance</Text>
        <TouchableOpacity onPress={() => setBalanceVisible(!balanceVisible)} accessibilityRole="button">
          <HugeiconsIcon
            icon={balanceVisible ? EyeIcon : EyeOffIcon}
            size={20}
            color="#FFF"
            strokeWidth={2}
          />
        </TouchableOpacity>
      </View>

      <View style={styles.amountContainer}>
        <Text style={styles.currency}>ETB </Text>
        <Text style={styles.amount}>{balanceVisible ? `${whole}.${decimal}` : "••••••••"}</Text>
      </View>

      <View style={styles.footerRow}>
        <Text style={styles.subLabel}>Available Balance</Text>
        <TouchableOpacity style={styles.addMoneyBtn} onPress={onAddMoney}>
          <HugeiconsIcon icon={Add01Icon} size={16} color="#FFF" strokeWidth={2} />
          <Text style={styles.addMoneyText}>Add Money</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.primary,
    borderRadius: 24,
    padding: 24,
    overflow: "hidden",
    position: "relative",
    ...shadow.lg,
  },
  patternImage: {
    position: "absolute",
    right: -10,
    bottom: -10,
    width: 180,
    height: 180,
    opacity: 0.3,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: spacing.md,
  },
  label: {
    fontSize: 14,
    color: "#FFF",
    fontWeight: "500",
  },
  amountContainer: {
    flexDirection: "row",
    alignItems: "flex-end",
    marginBottom: 32,
  },
  currency: {
    fontSize: 24,
    fontWeight: "700",
    color: "#FFF",
    marginBottom: 4,
  },
  amount: {
    fontSize: 36,
    fontWeight: "800",
    color: "#FFF",
    letterSpacing: -1,
  },
  footerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  subLabel: {
    fontSize: 14,
    color: "rgba(255,255,255,0.8)",
  },
  addMoneyBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.4)",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  addMoneyText: {
    color: "#FFF",
    fontWeight: "600",
    fontSize: 13,
  },
});

