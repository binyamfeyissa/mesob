import { View, Text, StyleSheet, ActivityIndicator } from "react-native";
import { colors, spacing, radius } from "../../theme/tokens";

const PRIMARY = "#16A34A";

interface Props {
  floatMinor: number;
  limitMinor: number;
  agentStatus: string;
  isLoading: boolean;
}

const STATUS_COLOR: Record<string, string> = {
  ACTIVE:       "#16A34A",
  PENDING:      "#D97706",
  SUSPENDED:    "#DC2626",
  UNREGISTERED: "#6B7280",
};

export function FloatHeroCard({ floatMinor, limitMinor, agentStatus, isLoading }: Props) {
  const pct = limitMinor > 0 ? Math.min(Math.round((floatMinor / limitMinor) * 100), 100) : 0;
  const isLow = limitMinor > 0 && pct < 20;
  const floatETB = (floatMinor / 100).toFixed(2);
  const ceilingETB = limitMinor > 0 ? (limitMinor / 100).toFixed(0) : "—";
  const statusColor = STATUS_COLOR[agentStatus] ?? colors.textMutedInverse;

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.label}>FLOAT BALANCE</Text>
        <View style={[styles.badge, { backgroundColor: statusColor + "25" }]}>
          <Text style={[styles.badgeText, { color: statusColor }]}>{agentStatus}</Text>
        </View>
      </View>
      
      {isLoading ? (
        <ActivityIndicator color={colors.textInverse} style={{ marginVertical: spacing.lg }} />
      ) : (
        <View style={styles.content}>
          <View style={styles.amountRow}>
            <Text style={styles.amount}>{floatETB}</Text>
            <Text style={styles.currency}> ETB</Text>
          </View>
          <Text style={styles.ceiling}>Ceiling: {ceilingETB} ETB</Text>
          
          <View style={styles.barContainer}>
            <View style={styles.barBg}>
              <View style={[styles.barFill, { width: `${pct}%` as any }, isLow && styles.barLow]} />
            </View>
            <Text style={styles.pct}>{pct}%</Text>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
    alignItems: "flex-start",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  label: {
    fontSize: 13, fontWeight: "600",
    color: colors.textMutedInverse,
    letterSpacing: 0.5,
  },
  content: { width: "100%" },
  amountRow: { flexDirection: "row", alignItems: "flex-end", marginBottom: 2 },
  amount: { fontSize: 48, fontWeight: "900", color: colors.textInverse, letterSpacing: -1, lineHeight: 54 },
  currency: { fontSize: 20, fontWeight: "700", color: colors.textMutedInverse, paddingBottom: 6 },
  ceiling: { fontSize: 14, color: colors.textMutedInverse, marginBottom: spacing.xl, fontWeight: "500" },
  barContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  barBg: { flex: 1, height: 10, backgroundColor: "rgba(255,255,255,0.15)", borderRadius: 5, overflow: "hidden" },
  barFill: { height: 10, backgroundColor: colors.gold, borderRadius: 5 },
  barLow: { backgroundColor: colors.error },
  pct: { fontSize: 14, fontWeight: "700", color: colors.textInverse },
  badge: { borderRadius: radius.full, paddingHorizontal: 10, paddingVertical: 4 },
  badgeText: { fontSize: 11, fontWeight: "800" },
});
