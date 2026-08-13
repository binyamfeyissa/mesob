import React, { useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet, Image, Pressable } from "react-native";
import { HugeiconsIcon } from "@hugeicons/react-native";
import {
  Add01Icon,
  EyeIcon,
  EyeOffIcon,
  SentIcon,
  Wallet02Icon,
} from "@hugeicons/core-free-icons";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "../../api/client";
import { useAuthStore } from "../../lib/authStore";
import { colors, shadow } from "../../theme/tokens";

interface BalanceResponse {
  data: { account_id: string; balance_minor: number; currency: string; as_of: string };
}

interface BalanceCardProps {
  onAddMoney?: () => void;
  onWithdrawMoney?: () => void;
}

export function BalanceCard({ onAddMoney, onWithdrawMoney }: BalanceCardProps) {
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
      {/* Background Watermark Illustration */}
      <Image
        source={require("../../assets/images/girl white.png")}
        style={styles.illustrationWatermark}
        resizeMode="contain"
      />

      {/* Top Header Row */}
      <View style={styles.headerRow}>
        <View style={styles.badgeWrap}>
          <View style={styles.activeDot} />
          <Text style={styles.badgeText}>TOTAL WALLET BALANCE</Text>
        </View>

        <TouchableOpacity
          style={styles.eyeToggleBtn}
          onPress={() => setBalanceVisible(!balanceVisible)}
          activeOpacity={0.7}
          accessibilityRole="button"
        >
          <HugeiconsIcon
            icon={balanceVisible ? EyeIcon : EyeOffIcon}
            size={18}
            color="#FFFFFF"
            strokeWidth={2}
          />
        </TouchableOpacity>
      </View>

      {/* Main Balance Display */}
      <View style={styles.amountContainer}>
        <Text style={styles.currency}>ETB</Text>
        <Text style={styles.amountWhole}>
          {balanceVisible ? whole : "••••••"}
        </Text>
        {balanceVisible && <Text style={styles.amountDecimal}>.{decimal}</Text>}
      </View>

      {/* Bottom Footer Actions */}
      <View style={styles.footerRow}>
        <TouchableOpacity
          style={styles.addMoneyBtn}
          onPress={onAddMoney}
          activeOpacity={0.8}
        >
          <HugeiconsIcon icon={Add01Icon} size={16} color={colors.primary} strokeWidth={2.5} />
          <Text style={styles.addMoneyText}>Add Money</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.withdrawBtn}
          onPress={onWithdrawMoney}
          activeOpacity={0.8}
        >
          <HugeiconsIcon icon={SentIcon} size={16} color="#FFFFFF" strokeWidth={2.2} />
          <Text style={styles.withdrawText}>Withdraw</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.primary,
    borderRadius: 26,
    padding: 22,
    overflow: "hidden",
    position: "relative",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 8,
  },

  illustrationWatermark: {
    position: "absolute",
    right: -14,
    bottom: -14,
    width: 175,
    height: 175,
    opacity: 0.22,
    zIndex: 0,
    pointerEvents: "none",
  },

  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
    zIndex: 1,
  },

  badgeWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.12)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.15)",
  },

  activeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#10B981",
    marginRight: 6,
  },

  badgeText: {
    fontSize: 9,
    fontWeight: "800",
    color: "#FFFFFF",
    letterSpacing: 0.8,
  },

  eyeToggleBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.14)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.15)",
  },

  amountContainer: {
    flexDirection: "row",
    alignItems: "baseline",
    marginBottom: 24,
    zIndex: 1,
  },

  currency: {
    fontSize: 18,
    fontWeight: "800",
    color: "rgba(255,255,255,0.85)",
    marginRight: 8,
  },

  amountWhole: {
    fontSize: 34,
    fontWeight: "800",
    color: "#FFFFFF",
    letterSpacing: -0.5,
  },

  amountDecimal: {
    fontSize: 20,
    fontWeight: "700",
    color: "rgba(255,255,255,0.75)",
  },

  footerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    zIndex: 1,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.14)",
  },

  addMoneyBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#FFFFFF",
    paddingVertical: 10,
    borderRadius: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 3,
  },

  addMoneyText: {
    color: colors.primary,
    fontWeight: "800",
    fontSize: 13,
  },

  withdrawBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "rgba(255,255,255,0.18)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.3)",
    paddingVertical: 10,
    borderRadius: 16,
  },

  withdrawText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 13,
  },
});
