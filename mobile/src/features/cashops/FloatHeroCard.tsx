import React, { useState } from "react";
import { View, Text, StyleSheet, ActivityIndicator, Image, TouchableOpacity } from "react-native";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { EyeIcon, EyeOffIcon } from "@hugeicons/core-free-icons";
import { colors, radius } from "../../theme/tokens";

interface Props {
  floatMinor: number;
  limitMinor: number;
  agentStatus: string;
  isLoading: boolean;
}

const STATUS_COLOR: Record<string, string> = {
  ACTIVE: "#10B981",
  PENDING: "#F59E0B",
  SUSPENDED: "#EF4444",
  UNREGISTERED: "#9CA3AF",
};

export function FloatHeroCard({ floatMinor, limitMinor, agentStatus, isLoading }: Props) {
  const [balanceVisible, setBalanceVisible] = useState(true);

  const pct = limitMinor > 0 ? Math.min(Math.round((floatMinor / limitMinor) * 100), 100) : 0;
  const isLow = limitMinor > 0 && pct < 20;

  const formatted = (floatMinor / 100).toLocaleString("en-ET", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const [whole, decimal] = formatted.split(".");
  const ceilingETB = limitMinor > 0 ? (limitMinor / 100).toLocaleString("en-ET") : "—";
  const statusColor = STATUS_COLOR[agentStatus] ?? "#FFFFFF";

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
          <View style={[styles.activeDot, { backgroundColor: statusColor }]} />
          <Text style={styles.badgeText}>FLOAT BALANCE · {agentStatus}</Text>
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
      {isLoading ? (
        <ActivityIndicator color="#FFFFFF" style={{ marginVertical: 20 }} />
      ) : (
        <View style={styles.content}>
          <View style={styles.amountContainer}>
            <Text style={styles.currency}>ETB</Text>
            <Text style={styles.amountWhole}>
              {balanceVisible ? whole : "••••••"}
            </Text>
            {balanceVisible && <Text style={styles.amountDecimal}>.{decimal}</Text>}
          </View>

          <Text style={styles.ceiling}>Ceiling: {ceilingETB} ETB</Text>

          {/* Utilization Bar */}
          <View style={styles.barContainer}>
            <View style={styles.barBg}>
              <View style={[styles.barFill, { width: `${pct}%` as any }, isLow && styles.barLow]} />
            </View>
            <Text style={styles.pct}>{pct}% utilized</Text>
          </View>
        </View>
      )}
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

  content: { zIndex: 1 },

  amountContainer: {
    flexDirection: "row",
    alignItems: "baseline",
    marginBottom: 4,
  },

  currency: {
    fontSize: 18,
    fontWeight: "800",
    color: "rgba(255,255,255,0.85)",
    marginRight: 8,
  },

  amountWhole: {
    fontSize: 36,
    fontWeight: "800",
    color: "#FFFFFF",
    letterSpacing: -0.5,
  },

  amountDecimal: {
    fontSize: 20,
    fontWeight: "700",
    color: "rgba(255,255,255,0.75)",
  },

  ceiling: {
    fontSize: 13,
    fontWeight: "600",
    color: "rgba(255,255,255,0.8)",
    marginBottom: 16,
  },

  barContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.14)",
  },
  barBg: { flex: 1, height: 8, backgroundColor: "rgba(255,255,255,0.2)", borderRadius: 4, overflow: "hidden" },
  barFill: { height: 8, backgroundColor: "#F59E0B", borderRadius: 4 },
  barLow: { backgroundColor: "#EF4444" },
  pct: { fontSize: 12, fontWeight: "700", color: "#FFFFFF" },
});
