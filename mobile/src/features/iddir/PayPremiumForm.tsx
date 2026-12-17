/**
 * DEAD / superseded (no importers; premium lives in IddirGroupDetail).
 * Kept for Phase 4 removal. Light Kinetik restyle, logic unchanged.
 */
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { apiFetch } from "../../api/client";
import { generateCaptureKey } from "../../sync/idempotency";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { ConfettiBurst } from "../../components/kinetik/confetti-burst";
import { MoneyField } from "../../components/kinetik/money-field";
import { StatusButton, type ButtonStatus } from "../../components/kinetik/status-button";
import { Card, useToast } from "../../components/mesob";
import { useT } from "../../i18n";

interface PayPremiumFormProps {
  groupId: string;
  premiumMinor: number;
  period: string; // e.g. "2026-05"
}

export function PayPremiumForm({ groupId, premiumMinor, period }: PayPremiumFormProps) {
  const t = useT();
  const toast = useToast();
  const { colors } = useKinetikTheme();
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<ButtonStatus>("idle");
  const [burst, setBurst] = useState(0);

  const handlePay = async () => {
    setLoading(true);
    setStatus("loading");
    const idemKey = generateCaptureKey();
    try {
      const res = await apiFetch<{ data: { premium_id: string; transaction_id: string; coverage: string } }>(
        `/iddir/groups/${groupId}/premium`,
        {
          method: "POST",
          headers: { "Idempotency-Key": idemKey },
          body: JSON.stringify({ period, idempotency_key: idemKey }),
        }
      );
      setStatus("success");
      setBurst((b) => b + 1);
      toast.show({
        title: t("groups.premiumPaid"),
        description: t("groups.coverageIs", { coverage: res.data.coverage }),
        tone: "success",
      });
    } catch (e: any) {
      setStatus("error");
      toast.show({ title: t("groups.paymentFailed"), description: e?.message, tone: "danger" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <ConfettiBurst trigger={burst || undefined}>
      <Card style={styles.card}>
        <MoneyField
          value={premiumMinor}
          onChangeValue={() => {}}
          label={t("groups.monthlyPremium", { period })}
          currency="ETB"
        />
        <Text style={[styles.note, { color: colors.textMuted }]}>{t("groups.amountFixed")}</Text>
        <View style={styles.ctaWrap}>
          <StatusButton
            status={status}
            disabled={loading}
            successLabel={t("groups.premiumPaid")}
            errorLabel={t("groups.retry")}
            onPress={handlePay}
          >
            {t("groups.payPremium")}
          </StatusButton>
        </View>
      </Card>
    </ConfettiBurst>
  );
}

const styles = StyleSheet.create({
  card: { margin: 16, gap: 10 },
  note: { fontSize: 12.5 },
  ctaWrap: { alignItems: "center" },
});
