/**
 * Wallet balance — real endpoint GET /ledger/accounts/:id/balance.
 * Plain Kinetik surface (home uses its own Flip Ledger; this is the
 * shared balance row for money screens).
 */
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { Add01Icon, EyeIcon, EyeOffIcon, Wallet01Icon } from "@hugeicons/core-free-icons";
import { apiFetch } from "../../api/client";
import { useAuthStore } from "../../lib/authStore";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { Skeleton, SkeletonGroup } from "../../components/kinetik/skeleton-sweep";
import { Card, formatETB } from "../../components/mesob";
import { useT } from "../../i18n";

interface BalanceResponse {
  data: { account_id: string; balance_minor: number; currency: string; as_of: string };
}

export function useWalletBalance() {
  const accountId = useAuthStore((s) => s.user?.walletAccountId ?? "");
  const query = useQuery<BalanceResponse>({
    queryKey: ["balance", accountId],
    queryFn: () => apiFetch(`/ledger/accounts/${accountId}/balance`),
    enabled: !!accountId,
    refetchInterval: 60_000,
  });
  return {
    ...query,
    accountId,
    balanceMinor: Number(query.data?.data?.balance_minor) || 0,
    hasBalance: query.data?.data?.balance_minor != null,
  };
}

export function BalanceCard({
  onAddMoney, onWithdrawMoney,
}: {
  onAddMoney?: () => void;
  onWithdrawMoney?: () => void;
  compact?: boolean;
}) {
  const t = useT();
  const { colors } = useKinetikTheme();
  const { balanceMinor, hasBalance, isLoading } = useWalletBalance();
  const [visible, setVisible] = useState(true);

  return (
    <Card>
      <View style={styles.head}>
        <Text style={[styles.label, { color: colors.textMuted }]}>{t("money.balance")}</Text>
        <Pressable onPress={() => setVisible((v) => !v)} accessibilityRole="button"
          accessibilityLabel={visible ? t("home.hideBalance") : t("home.showBalance")} hitSlop={8}>
          <HugeiconsIcon icon={visible ? EyeIcon : EyeOffIcon} size={20} color={colors.textMuted} strokeWidth={1.8} />
        </Pressable>
      </View>
      {isLoading && !hasBalance ? (
        <SkeletonGroup><Skeleton height={34} width="55%" radius={10} /></SkeletonGroup>
      ) : (
        <Text style={[styles.amount, { color: colors.text }]}>
          {visible ? `ETB ${formatETB(balanceMinor)}` : "ETB ••••••"}
        </Text>
      )}
      {(onAddMoney || onWithdrawMoney) && (
        <View style={styles.actions}>
          {onAddMoney ? (
            <Pressable onPress={onAddMoney} accessibilityRole="button" accessibilityLabel={t("money.add")}
              style={[styles.action, { backgroundColor: colors.ember }]}>
              <HugeiconsIcon icon={Add01Icon} size={17} color={colors.onEmber} strokeWidth={2.2} />
              <Text style={[styles.actionText, { color: colors.onEmber }]}>{t("home.add")}</Text>
            </Pressable>
          ) : null}
          {onWithdrawMoney ? (
            <Pressable onPress={onWithdrawMoney} accessibilityRole="button" accessibilityLabel={t("money.withdraw")}
              style={[styles.action, { backgroundColor: colors.surfaceSunken, borderWidth: 1, borderColor: colors.border }]}>
              <HugeiconsIcon icon={Wallet01Icon} size={17} color={colors.text} strokeWidth={1.9} />
              <Text style={[styles.actionText, { color: colors.text }]}>{t("home.withdraw")}</Text>
            </Pressable>
          ) : null}
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  label: { fontSize: 13, fontWeight: "700" },
  amount: { fontSize: 30, fontWeight: "800", letterSpacing: -0.6, marginTop: 6 },
  actions: { flexDirection: "row", gap: 10, marginTop: 16 },
  action: {
    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
    borderRadius: 14, paddingVertical: 12,
  },
  actionText: { fontSize: 14.5, fontWeight: "800" },
});
