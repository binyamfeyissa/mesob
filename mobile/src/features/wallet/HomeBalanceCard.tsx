/**
 * Home balance card — Kinetik Flip Ledger FRONT face only: small-caps
 * month ledger label, Balance, big rolling amount (Odometer), and a
 * bottom In / Out / Saved row from real this-month entries.
 * It does NOT flip: no back face, no tap-to-flip, no account/QR/copy.
 * Ripple Field background kept (no photo). Hide/show crossfades the
 * amount to bullets; showing it rolls the digits back in.
 * Saved % is derived only from the real in/out shown (net ÷ in);
 * when that is not meaningful the third stat is the honest Net amount.
 */
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { FadeInDown, FadeOutUp } from "react-native-reanimated";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react-native";
import {
  ArrowDownLeft01Icon, ArrowUpRight01Icon, EyeIcon, EyeOffIcon, PiggyBankIcon,
} from "@hugeicons/core-free-icons";
import { Odometer } from "../../components/kinetik/odometer";
import { RippleField } from "../../components/kinetik/ripple-field";
import { Skeleton, SkeletonGroup } from "../../components/kinetik/skeleton-sweep";
import { formatETB } from "../../components/mesob";
import { useT } from "../../i18n";

const BLUE = "#3B82F6";
const GREEN = "#5BE49B";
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

  const monthName = t("activity.monthNames").split(",")[new Date().getMonth()] ?? "";
  const ledgerLabel = t("home.ledger", { month: monthName }).toUpperCase();

  // Responsive amount size: longer balances step down instead of clipping.
  const amountText = formatETB(balanceMinor);
  const amountSize = amountText.length <= 10 ? 40 : amountText.length <= 13 ? 33 : 27;

  const netMinor = hasMonth ? monthInMinor - monthOutMinor : 0;
  const savedPct = hasMonth && monthInMinor > 0 && netMinor >= 0
    ? Math.round((netMinor / monthInMinor) * 100)
    : null;

  const stat = (
    label: string,
    value: string,
    icon: IconSvgElement,
    tint: string,
  ) => (
    <View style={styles.stat}>
      <View style={styles.statLabelRow}>
        <HugeiconsIcon icon={icon} size={12} color={tint} strokeWidth={2.2} />
        <Text style={styles.statLabel} numberOfLines={1}>{label.toUpperCase()}</Text>
      </View>
      <Text
        style={styles.statValue}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.65}
      >
        {visible ? value : "••••"}
      </Text>
    </View>
  );

  return (
    <RippleField accentColor={BLUE} baseColor="#0A0A0A" dotColor="rgba(255,255,255,0.35)" style={styles.card}>
      <View style={styles.inner}>
        {/* Month ledger label + hide/show */}
        <View style={styles.topRow}>
          <Text style={styles.ledgerLabel} numberOfLines={1}>{ledgerLabel}</Text>
          <Pressable
            onPress={() => setVisible((v) => !v)}
            accessibilityRole="button"
            accessibilityLabel={visible ? t("home.hideBalance") : t("home.showBalance")}
            accessibilityState={{ expanded: visible }}
            hitSlop={12}
            style={styles.eyeBtn}
          >
            <HugeiconsIcon icon={visible ? EyeIcon : EyeOffIcon} size={19} color={INK} strokeWidth={1.8} />
          </Pressable>
        </View>

        <Text style={styles.balanceLabel}>{t("balance")}</Text>

        {/* Big amount: Odometer rolls on change and on show. */}
        <View style={styles.amountSlot}>
          {loading ? (
            <SkeletonGroup accessibilityLabel={t("common.loading")}>
              <Skeleton width="58%" height={42} radius={12} />
            </SkeletonGroup>
          ) : visible ? (
            <Animated.View
              key="shown"
              entering={FadeInDown.duration(260)}
              exiting={FadeOutUp.duration(160)}
            >
              <Odometer
                value={balanceMinor / 100}
                decimals={2}
                locale="en-US"
                prefix="ETB "
                style={[styles.amount, { fontSize: amountSize }]}
              />
            </Animated.View>
          ) : (
            <Animated.View
              key="hidden"
              entering={FadeInDown.duration(260)}
              exiting={FadeOutUp.duration(160)}
            >
              <Text
                style={[styles.amount, { fontSize: amountSize }]}
                accessibilityLabel={t("home.hideBalance")}
              >
                ETB ••••••
              </Text>
            </Animated.View>
          )}
        </View>

        {/* Bottom In / Out / Saved — real this-month entries only */}
        {hasMonth ? (
          <>
            <View style={styles.divider} />
            <View style={styles.statRow}>
              {stat(
                t("activity.monthIn"),
                `ETB ${formatETB(monthInMinor, 0)}`,
                ArrowDownLeft01Icon,
                GREEN,
              )}
              <View style={styles.statSep} />
              {stat(
                t("activity.monthOut"),
                `ETB ${formatETB(monthOutMinor, 0)}`,
                ArrowUpRight01Icon,
                BLUE,
              )}
              <View style={styles.statSep} />
              {savedPct != null
                ? stat(t("home.saved"), `${savedPct}%`, PiggyBankIcon, GREEN)
                : stat(
                    t("activity.net"),
                    `${netMinor < 0 ? "−" : ""}ETB ${formatETB(Math.abs(netMinor), 0)}`,
                    PiggyBankIcon,
                    BLUE,
                  )}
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
  inner: { padding: 22 },
  topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  ledgerLabel: {
    fontSize: 11.5, fontWeight: "800", letterSpacing: 1.6, color: INK_MUTED, flexShrink: 1,
  },
  eyeBtn: {
    width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.10)",
  },
  balanceLabel: { fontSize: 14, fontWeight: "600", color: INK_MUTED, marginTop: 14 },
  amountSlot: { minHeight: 52, justifyContent: "center", marginTop: 2 },
  amount: { fontWeight: "800", letterSpacing: -0.8, color: INK, fontVariant: ["tabular-nums"] },
  divider: {
    height: StyleSheet.hairlineWidth, backgroundColor: "rgba(255,255,255,0.14)",
    marginTop: 18, marginBottom: 14,
  },
  statRow: { flexDirection: "row", alignItems: "stretch", gap: 14 },
  stat: { flex: 1, minWidth: 0, gap: 3 },
  statSep: { width: StyleSheet.hairlineWidth, backgroundColor: "rgba(255,255,255,0.14)" },
  statLabelRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  statLabel: {
    fontSize: 10.5, fontWeight: "800", letterSpacing: 1.1, color: INK_MUTED, flexShrink: 1,
  },
  statValue: { fontSize: 15, fontWeight: "800", color: INK },
});
