/**
 * DEAD / superseded (no importers; contribution lives in IqubGroupDetail).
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

interface ContributeFormProps {
  groupId: string;
  cycleId: string;
  cycleMinor: number;
}

export function ContributeForm({ groupId, cycleId, cycleMinor }: ContributeFormProps) {
  const t = useT();
  const toast = useToast();
  const { colors } = useKinetikTheme();
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<ButtonStatus>("idle");
  const [burst, setBurst] = useState(0);

  const handleContribute = async () => {
    setLoading(true);
    setStatus("loading");
    const idemKey = generateCaptureKey();
    try {
      const res = await apiFetch<{ data: { contribution_id: string; transaction_id: string; cycle_status: string } }>(
        `/iqub/groups/${groupId}/contribute`,
        {
          method: "POST",
          headers: { "Idempotency-Key": idemKey },
          body: JSON.stringify({ cycle_id: cycleId, idempotency_key: idemKey }),
        }
      );
      setStatus("success");
      setBurst((b) => b + 1);
      toast.show({
        title: t("groups.contributed"),
        description: t("groups.cycleStatus", { status: res.data.cycle_status }),
        tone: "success",
      });
    } catch (e: any) {
      setStatus("error");
      toast.show({ title: t("groups.contribFailed"), description: e?.message, tone: "danger" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <ConfettiBurst trigger={burst || undefined}>
      <Card style={styles.card}>
        <MoneyField
          value={cycleMinor}
          onChangeValue={() => {}}
          label={t("groups.thisCycle")}
          currency="ETB"
        />
        <Text style={[styles.note, { color: colors.textMuted }]}>{t("groups.amountFixed")}</Text>
        <View style={styles.ctaWrap}>
          <StatusButton
            status={status}
            disabled={loading}
            successLabel={t("groups.contributed")}
            errorLabel={t("groups.retry")}
            onPress={handleContribute}
          >
            {t("groups.contributeNow")}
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
