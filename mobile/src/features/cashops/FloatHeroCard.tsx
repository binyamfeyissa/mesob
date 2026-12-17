/**
 * Agent float summary card — Kinetik Phase 3, gold-led (ember in agent
 * variant). Real /agent/float values only, hide/show preserved.
 */
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { EyeIcon, EyeOffIcon } from "@hugeicons/core-free-icons";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { Skeleton, SkeletonGroup } from "../../components/kinetik/skeleton-sweep";
import { StatusPill, formatETB } from "../../components/mesob";
import { useT } from "../../i18n";

interface Props {
  floatMinor: number;
  limitMinor: number;
  agentStatus: string;
  isLoading: boolean;
}

export function FloatHeroCard({ floatMinor, limitMinor, agentStatus, isLoading }: Props) {
  const t = useT();
  const { colors } = useKinetikTheme();
  const [balanceVisible, setBalanceVisible] = useState(true);
  const pct = limitMinor > 0 ? Math.min(Math.round((floatMinor / limitMinor) * 100), 100) : 0;

  return (
    <View style={[styles.card, { backgroundColor: colors.ember }]}>
      <View style={styles.topRow}>
        <Text style={[styles.label, { color: colors.onEmber }]}>
          {t("agent.float").toUpperCase()}
        </Text>
        <Pressable
          onPress={() => setBalanceVisible((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel={balanceVisible ? t("home.hideBalance") : t("home.showBalance")}
          hitSlop={12}
          style={styles.eyeBtn}
        >
          <HugeiconsIcon
            icon={balanceVisible ? EyeIcon : EyeOffIcon}
            size={20}
            color={colors.onEmber}
            strokeWidth={1.8}
          />
        </Pressable>
      </View>

      {isLoading ? (
        <SkeletonGroup accessibilityLabel={t("common.loading")}>
          <Skeleton width="58%" height={40} radius={12} />
        </SkeletonGroup>
      ) : (
        <Text style={[styles.amount, { color: colors.onEmber }]} numberOfLines={1} adjustsFontSizeToFit>
          {balanceVisible ? `ETB ${formatETB(floatMinor)}` : "ETB ••••••"}
        </Text>
      )}

      <View style={styles.bottomRow}>
        <Text style={[styles.sub, { color: colors.onEmber }]}>
          {t("agent.floatCeiling")}: {limitMinor > 0 ? `ETB ${formatETB(limitMinor, 0)}` : "—"}
          {limitMinor > 0 ? ` · ${t("agent.floatUtilized", { pct })}` : ""}
        </Text>
        <StatusPill
          label={agentStatus}
          tone={agentStatus === "ACTIVE" ? "success" : agentStatus === "SUSPENDED" ? "danger" : "warning"}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 24, padding: 20, gap: 14 },
  topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  label: { fontSize: 11.5, fontWeight: "800", letterSpacing: 1.1, opacity: 0.85 },
  eyeBtn: {
    width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.14)",
  },
  amount: { fontSize: 36, fontWeight: "800", letterSpacing: -0.8 },
  bottomRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  sub: { fontSize: 12.5, fontWeight: "600", opacity: 0.9, flex: 1 },
});
