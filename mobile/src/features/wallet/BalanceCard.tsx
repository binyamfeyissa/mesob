import React, { useState } from "react";
import {
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { HugeiconsIcon } from "@hugeicons/react-native";
import {
  Add01Icon,
  ArrowRight01Icon,
  EyeIcon,
  EyeOffIcon,
  SentIcon,
} from "@hugeicons/core-free-icons";
import { useQuery } from "@tanstack/react-query";

import { apiFetch } from "../../api/client";
import { useAuthStore } from "../../lib/authStore";

interface BalanceResponse {
  data: {
    account_id: string;
    balance_minor: number;
    currency: string;
    as_of: string;
  };
}

interface BalanceCardProps {
  onAddMoney?: () => void;
  onWithdrawMoney?: () => void;
  compact?: boolean;
}

export function BalanceCard({
  onAddMoney,
  onWithdrawMoney,
  compact = false,
}: BalanceCardProps) {
  const { user } = useAuthStore();

  const [balanceVisible, setBalanceVisible] =
    useState(true);

  const { data } =
    useQuery<BalanceResponse>({
      queryKey: [
        "balance",
        user?.walletAccountId,
      ],

      queryFn: () =>
        apiFetch(
          `/ledger/accounts/${user?.walletAccountId}/balance`
        ),

      enabled: !!user?.walletAccountId,

      refetchInterval: 60_000,
    });

  const balance =
    data?.data?.balance_minor ?? 0;

  const formatted =
    (balance / 100).toLocaleString(
      "en-ET",
      {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }
    );

  const [whole, decimal] =
    formatted.split(".");

  return (
    <LinearGradient
      colors={[
        "#1B80F5",
        "#1264D9",
        "#0A4DBA",
      ]}
      start={{
        x: 0,
        y: 0,
      }}
      end={{
        x: 1,
        y: 1,
      }}
      style={[
        styles.card,
        compact && styles.cardCompact,
      ]}
    >
      {/* ==========================================================
          WATERMARK
          ========================================================== */}

      <Image
        source={require("../../assets/images/girl white.png")}
        resizeMode="contain"
        style={[
          styles.watermark,
          compact &&
          styles.watermarkCompact,
        ]}
      />

      {/* ==========================================================
          HEADER
          ========================================================== */}

      <View style={styles.topRow}>
        <Text
          style={[
            styles.balanceLabel,
            compact &&
            styles.balanceLabelCompact,
          ]}
        >
          TOTAL WALLET BALANCE
        </Text>

        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() =>
            setBalanceVisible(
              (value) => !value
            )
          }
          style={styles.eyeButton}
        >
          <HugeiconsIcon
            icon={
              balanceVisible
                ? EyeIcon
                : EyeOffIcon
            }
            size={22}
            color="#FFFFFF"
            strokeWidth={1.8}
          />
        </TouchableOpacity>
      </View>

      {/* ==========================================================
          BALANCE
          ========================================================== */}

      <View style={styles.amountRow}>
        <Text
          style={[
            styles.currency,
            compact &&
            styles.currencyCompact,
          ]}
        >
          ETB
        </Text>

        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.65}
          style={[
            styles.amountWhole,
            compact &&
            styles.amountWholeCompact,
          ]}
        >
          {balanceVisible
            ? whole
            : "••••••"}
        </Text>

        {balanceVisible && (
          <Text
            style={[
              styles.amountDecimal,
              compact &&
              styles.amountDecimalCompact,
            ]}
          >
            .{decimal}
          </Text>
        )}
      </View>

      {/* ==========================================================
          ACTIONS
          ========================================================== */}

      <View
        style={[
          styles.actions,
          compact && styles.actionsCompact,
        ]}
      >
        <TouchableOpacity
          activeOpacity={0.86}
          onPress={onAddMoney}
          style={[
            styles.primaryAction,
            compact &&
            styles.primaryActionCompact,
          ]}
        >
          <HugeiconsIcon
            icon={Add01Icon}
            size={22}
            color="#1252B7"
            strokeWidth={2.1}
          />

          <Text
            style={[
              styles.primaryActionText,
              compact &&
              styles.actionTextCompact,
            ]}
          >
            Add Money
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.75}
          onPress={onWithdrawMoney}
          style={[
            styles.secondaryAction,
            compact &&
            styles.secondaryActionCompact,
          ]}
        >
          <HugeiconsIcon
            icon={SentIcon}
            size={21}
            color="#FFFFFF"
            strokeWidth={1.8}
          />

          <Text
            style={[
              styles.secondaryActionText,
              compact &&
              styles.actionTextCompact,
            ]}
          >
            Withdraw
          </Text>

          <HugeiconsIcon
            icon={ArrowRight01Icon}
            size={17}
            color="#FFFFFF"
            strokeWidth={1.8}
          />
        </TouchableOpacity>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  card: {
    height: 192,
    borderRadius: 30,
    paddingHorizontal: 26,
    paddingTop: 22,
    paddingBottom: 18,
    overflow: "hidden",

    shadowColor: "#145ED0",
    shadowOffset: {
      width: 0,
      height: 12,
    },
    shadowOpacity: 0.22,
    shadowRadius: 20,
    elevation: 8,
  },

  cardCompact: {
    height: 168,
    borderRadius: 26,
    paddingHorizontal: 22,
    paddingTop: 18,
    paddingBottom: 14,
  },

  watermark: {
    position: "absolute",
    width: 210,
    height: 210,
    right: -28,
    bottom: -46,
    opacity: 0.13,
  },

  watermarkCompact: {
    width: 175,
    height: 175,
    right: -30,
    bottom: -42,
  },

  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    zIndex: 2,
  },

  balanceLabel: {
    color: "rgba(255,255,255,0.92)",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1.5,
  },

  balanceLabelCompact: {
    fontSize: 10,
    letterSpacing: 1.2,
  },

  eyeButton: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },

  amountRow: {
    flexDirection: "row",
    alignItems: "baseline",
    marginTop: 10,
    zIndex: 2,
    flex: 1,
  },

  currency: {
    color: "#FFFFFF",
    fontSize: 19,
    lineHeight: 28,
    fontWeight: "800",
    marginRight: 13,
  },

  currencyCompact: {
    fontSize: 16,
    marginRight: 9,
  },

  amountWhole: {
    color: "#FFFFFF",
    fontSize: 47,
    lineHeight: 55,
    fontWeight: "900",
    letterSpacing: -1.8,
    flexShrink: 1,
  },

  amountWholeCompact: {
    fontSize: 39,
    lineHeight: 46,
  },

  amountDecimal: {
    color: "rgba(255,255,255,0.9)",
    fontSize: 24,
    lineHeight: 29,
    fontWeight: "600",
  },

  amountDecimalCompact: {
    fontSize: 20,
  },

  actions: {
    flexDirection: "row",
    gap: 12,
    zIndex: 2,
  },

  actionsCompact: {
    gap: 9,
  },

  primaryAction: {
    flex: 1,
    height: 52,
    borderRadius: 17,
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },

  primaryActionCompact: {
    height: 45,
    borderRadius: 15,
  },

  secondaryAction: {
    flex: 1,
    height: 52,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.34)",
    backgroundColor: "rgba(255,255,255,0.07)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },

  secondaryActionCompact: {
    height: 45,
    borderRadius: 15,
  },

  primaryActionText: {
    color: "#1252B7",
    fontSize: 16,
    fontWeight: "800",
  },

  secondaryActionText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },

  actionTextCompact: {
    fontSize: 14,
  },
});