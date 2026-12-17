/**
 * Home balance card — static, designed (no flip).
 * Everything is visible at once: balance with hide/show, account number
 * with copy, QR, and this month's money in/out when real entries exist.
 * Ripple Field background on a deep #0A0A0A ground, blue accent, gold
 * secondary. No edge line on any side.
 */
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { HugeiconsIcon } from "@hugeicons/react-native";
import {
  ArrowDownLeft01Icon, ArrowUpRight01Icon, Copy01Icon, EyeIcon, EyeOffIcon,
} from "@hugeicons/core-free-icons";
import * as Clipboard from "expo-clipboard";
import QRCode from "react-native-qrcode-svg";
import { RippleField } from "../../components/kinetik/ripple-field";
import { Skeleton, SkeletonGroup } from "../../components/kinetik/skeleton-sweep";
import { formatETB, useToast } from "../../components/mesob";
import { useT } from "../../i18n";

const GOLD = "#C9A24B";
const BLUE = "#3B82F6";
const INK = "#FFFFFF";
const INK_MUTED = "rgba(255,255,255,0.62)";

export interface HomeBalanceCardProps {
  balanceMinor: number;
  loading: boolean;
  accountId: string;
  /** Real this-month totals from loaded entries; null hides the row. */
  monthInMinor: number | null;
  monthOutMinor: number | null;
}

export function HomeBalanceCard({
  balanceMinor, loading, accountId, monthInMinor, monthOutMinor,
}: HomeBalanceCardProps) {
  const t = useT();
  const toast = useToast();
  const [visible, setVisible] = useState(true);

  const copyAccount = async () => {
    if (!accountId) return;
    await Clipboard.setStringAsync(accountId);
    toast.show({ title: t("home.copied"), tone: "success" });
  };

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
        {monthInMinor != null && monthOutMinor != null ? (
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
        ) : null}

        <View style={styles.divider} />

        {/* Account + copy + QR */}
        <View style={styles.accountRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>{t("home.account").toUpperCase()}</Text>
            <Text style={styles.accountId} numberOfLines={1} selectable>
              {accountId || "—"}
            </Text>
            {accountId ? (
              <Pressable
                onPress={copyAccount}
                accessibilityRole="button"
                accessibilityLabel={t("home.copyAccount")}
                style={styles.copyBtn}
              >
                <HugeiconsIcon icon={Copy01Icon} size={14} color={GOLD} strokeWidth={2} />
                <Text style={styles.copyText}>{t("home.copyAccount")}</Text>
              </Pressable>
            ) : null}
          </View>
          {accountId ? (
            <View style={styles.qrWrap}>
              <QRCode value={accountId} size={68} backgroundColor="#FFFFFF" color="#0A0A0A" />
            </View>
          ) : null}
        </View>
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
  monthRow: { flexDirection: "row", gap: 28, marginTop: 18 },
  monthStat: { gap: 4 },
  monthLabelRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  monthLabel: { fontSize: 11.5, fontWeight: "700", color: INK_MUTED },
  monthValue: { fontSize: 16, fontWeight: "800", color: INK },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: "rgba(255,255,255,0.14)", marginVertical: 20 },
  accountRow: { flexDirection: "row", alignItems: "center", gap: 16 },
  accountId: { fontSize: 15, fontWeight: "700", color: INK, marginTop: 6, letterSpacing: 0.2 },
  copyBtn: {
    flexDirection: "row", alignItems: "center", gap: 6, marginTop: 12, alignSelf: "flex-start",
    backgroundColor: "rgba(201,162,75,0.16)", borderRadius: 999,
    paddingHorizontal: 12, paddingVertical: 7,
  },
  copyText: { fontSize: 12.5, fontWeight: "700", color: GOLD },
  qrWrap: { backgroundColor: "#FFFFFF", borderRadius: 16, padding: 8 },
});
