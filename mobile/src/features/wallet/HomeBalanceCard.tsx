/**
 * Home balance card — clean and static (no flip, no account section).
 * Balance with hide/show and this month's money in/out when real entries
 * exist. No QR, no copy button, no account number: agent cash lives
 * behind the Cash In / Cash Out buttons under the card. Ripple Field
 * background on a deep #0A0A0A ground, blue accent, gold secondary.
 */
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { HugeiconsIcon } from "@hugeicons/react-native";
import {
  ArrowDownLeft01Icon, ArrowUpRight01Icon, EyeIcon, EyeOffIcon,
} from "@hugeicons/core-free-icons";
import { RippleField } from "../../components/kinetik/ripple-field";
import { Skeleton, SkeletonGroup } from "../../components/kinetik/skeleton-sweep";
import { formatETB } from "../../components/mesob";
import { useT } from "../../i18n";

const GOLD = "#C9A24B";
const BLUE = "#3B82F6";
const INK = "#FFFFFF";
const INK_MUTED = "rgba(255,255,255,0.62)";

export interface HomeBalanceCardProps {
  balanceMinor: number;
  loading: boolean;
  /** Real this-month totals from loaded entries; null hides the row. */
  monthInMinor: number | null;
  monthOutMinor: number | null;
}

export function HomeBalanceCard({
  balanceMinor, loading, monthInMinor, monthOutMinor,
}: HomeBalanceCardProps) {
  const t = useT();
  const [visible, setVisible] = useState(true);
  const hasMonth = monthInMinor != null && monthOutMinor != null;

  return (
    <RippleField accentColor={BLUE} style={styles.card}>
      <View style={styles.inner}>
        {/* Label + hide/show */}
        <View style={styles.topRow}>
          <View style={styles.labelRow}>
            <View style={styles.goldDot} />
            <Text style={styles.label}>{t("totalBalance").toUpperCase()}</Text>
          </View>
          <Pressable
            onPress={() => setVisible((v) => !v)}
            accessibilityRole="button"
            accessibilityLabel={visible ? t("home.hideBalance") : t("home.showBalance")}
            hitSlop={12}
            style={styles.eyeBtn}
          >
            <HugeiconsIcon icon={visible ? EyeIcon : EyeOffIcon} size={19} color={INK} strokeWidth={1.8} />
          </Pressable>
        </View>

        {/* Balance */}
        {loading ? (
          <SkeletonGroup accessibilityLabel={t("common.loading")} style={styles.balanceSkeleton}>
            <Skeleton width="58%" height={42} radius={12} />
          </SkeletonGroup>
        ) : (
          <Text style={styles.balance} numberOfLines={1} adjustsFontSizeToFit>
            {visible ? `ETB ${formatETB(balanceMinor)}` : "ETB ••••••"}
          </Text>
        )}

        {/* Month in / out — real entries only */}
        {hasMonth ? (
          <>
            <View style={styles.divider} />
            <View style={styles.monthRow}>
              <View style={styles.monthStat}>
                <View style={styles.monthLabelRow}>
                  <HugeiconsIcon icon={ArrowDownLeft01Icon} size={13} color={GOLD} strokeWidth={2.2} />
                  <Text style={styles.monthLabel}>{t("home.moneyIn")} · {t("home.thisMonth")}</Text>
                </View>
                <Text style={styles.monthValue}>
                  {visible ? `ETB ${formatETB(monthInMinor, 0)}` : "ETB ••••"}
                </Text>
              </View>
              <View style={styles.monthStat}>
                <View style={styles.monthLabelRow}>
                  <HugeiconsIcon icon={ArrowUpRight01Icon} size={13} color={BLUE} strokeWidth={2.2} />
                  <Text style={styles.monthLabel}>{t("home.moneyOut")} · {t("home.thisMonth")}</Text>
                </View>
                <Text style={styles.monthValue}>
                  {visible ? `ETB ${formatETB(monthOutMinor, 0)}` : "ETB ••••"}
                </Text>
              </View>
            </View>
          </>
        ) : null}
      </View>
    </RippleField>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 30,
    overflow: "hidden",
    backgroundColor: "#0A0A0A",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.10)",
  },
  inner: { padding: 24 },
  topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  labelRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  goldDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: GOLD },
  label: { fontSize: 11.5, fontWeight: "800", letterSpacing: 1.2, color: INK_MUTED },
  eyeBtn: {
    width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.10)",
  },
  balance: { fontSize: 42, fontWeight: "800", letterSpacing: -1, color: INK, marginTop: 12 },
  balanceSkeleton: { marginTop: 12 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: "rgba(255,255,255,0.14)", marginTop: 20, marginBottom: 16 },
  monthRow: { flexDirection: "row", gap: 28 },
  monthStat: { gap: 4 },
  monthLabelRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  monthLabel: { fontSize: 11.5, fontWeight: "700", color: INK_MUTED },
  monthValue: { fontSize: 16, fontWeight: "800", color: INK },
});
