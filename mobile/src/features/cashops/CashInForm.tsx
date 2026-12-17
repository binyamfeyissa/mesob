/**
 * Agent cash-in — Kinetik Phase 3. PhoneField + MoneyField + confirm dialog
 * + StatusButton + toast. API, idempotency key and offline-queue behaviour
 * preserved exactly: 4xx business errors surface and are NOT enqueued;
 * network failures enqueue for sync and show the queued NoticeBar.
 */
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { generateCaptureKey } from "../../sync/idempotency";
import { operationQueue } from "../../sync/queue";
import { apiFetch, ApiError, getAccessToken } from "../../api/client";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { MoneyField } from "../../components/kinetik/money-field";
import { StatusButton, type ButtonStatus } from "../../components/kinetik/status-button";
import { NoticeBar } from "../../components/kinetik/notice-bar";
import { FilterChips } from "../../components/kinetik/filter-chips";
import { PopDialog } from "../../components/kinetik/pop-dialog";
import {
  Card, PhoneField, formatETB, isValidEthiopianMobile, toMsisdn, useToast,
} from "../../components/mesob";
import { useT } from "../../i18n";

const PRESETS = [100, 500, 1000, 5000];

export function CashInForm() {
  const t = useT();
  const toast = useToast();
  const { colors } = useKinetikTheme();
  const queryClient = useQueryClient();
  const [national, setNational] = useState("");
  const [amountMinor, setAmountMinor] = useState(0);
  const [status, setStatus] = useState<ButtonStatus>("idle");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [queuedFor, setQueuedFor] = useState<string | null>(null);

  const parsedAmount = amountMinor / 100;

  const handleSubmit = async () => {
    const fullMsisdn = toMsisdn(national);
    setConfirmOpen(false);
    setStatus("loading");
    const captureKey = generateCaptureKey();
    try {
      if (getAccessToken()) {
        await apiFetch("/agent/cash-in", {
          method: "POST",
          headers: { "Idempotency-Key": captureKey },
          body: JSON.stringify({
            user_msisdn: fullMsisdn,
            amount_minor: amountMinor,
            captured_at: new Date().toISOString(),
          }),
        });
        queryClient.invalidateQueries({ queryKey: ["agent-float"] });
        queryClient.invalidateQueries({ queryKey: ["agent-recent-transactions"] });
        setStatus("success");
        toast.show({
          title: t("cashIn"),
          description: t("agent.cashInSuccess", { amount: formatETB(amountMinor), phone: fullMsisdn }),
          tone: "success",
        });
      } else {
        operationQueue.enqueue({
          id: captureKey,
          type: "CASH_IN",
          payload: { user_msisdn: fullMsisdn, amount_minor: amountMinor },
          capturedAt: new Date().toISOString(),
        });
        setStatus("success");
        setQueuedFor(fullMsisdn);
        toast.show({
          title: t("agent.cashQueuedTitle"),
          description: t("agent.cashQueuedText", { phone: fullMsisdn }),
          tone: "warning",
        });
      }
      setNational("");
      setAmountMinor(0);
    } catch (e: unknown) {
      if (e instanceof ApiError && e.status >= 400 && e.status < 500) {
        // Business logic failure (e.g. 422 USER_NOT_FOUND): surface, do NOT enqueue.
        const rawMsg = e.message || t("agent.cashFailedTitle");
        const cleanMsg = rawMsg.includes(":") ? rawMsg.split(":").slice(1).join(":").trim() : rawMsg;
        setStatus("error");
        toast.show({ title: t("agent.cashFailedTitle"), description: cleanMsg || rawMsg, tone: "danger" });
      } else {
        // True network drop or offline failure: queue for sync.
        operationQueue.enqueue({
          id: captureKey,
          type: "CASH_IN",
          payload: { user_msisdn: fullMsisdn, amount_minor: amountMinor },
          capturedAt: new Date().toISOString(),
        });
        setStatus("success");
        setQueuedFor(fullMsisdn);
        toast.show({ title: t("agent.cashQueuedTitle"), description: t("agent.cashQueuedOffline"), tone: "warning" });
        setNational("");
        setAmountMinor(0);
      }
    } finally {
      setTimeout(() => setStatus("idle"), 1600);
    }
  };

  const onConfirmPress = () => {
    if (!isValidEthiopianMobile(national) || amountMinor <= 0) {
      toast.show({ title: t("agent.cashFailedTitle"), description: t("agent.cashInvalid"), tone: "danger" });
      return;
    }
    setConfirmOpen(true);
  };

  return (
    <View style={styles.wrap}>
      {queuedFor ? (
        <NoticeBar
          messages={[{ text: t("agent.cashQueuedText", { phone: queuedFor }) }]}
          onDismiss={() => setQueuedFor(null)}
        />
      ) : null}

      <Card>
        <PhoneField
          label={t("agent.cashCustomerPhone")}
          value={national}
          onChangeText={setNational}
        />
      </Card>

      <Card>
        <Text style={[styles.label, { color: colors.textMuted }]}>{t("agent.cashAmount")}</Text>
        <MoneyField
          value={amountMinor}
          onChangeValue={setAmountMinor}
          label={t("agent.cashAmount")}
          currency="ETB "
        />
        <FilterChips
          accessibilityLabel={t("agent.cashAmount")}
          multiple={false}
          options={PRESETS.map((p) => ({ value: String(p), label: `+${p.toLocaleString("en-US")}` }))}
          value={PRESETS.includes(parsedAmount) ? [String(parsedAmount)] : []}
          onValueChange={(vals) => {
            const v = vals[vals.length - 1];
            if (v) setAmountMinor(Number(v) * 100);
          }}
          style={styles.presets}
        />
      </Card>

      {amountMinor > 0 ? (
        <Card>
          <Text style={[styles.summaryTitle, { color: colors.text }]}>{t("agent.cashSummary")}</Text>
          <View style={styles.row}>
            <Text style={[styles.rowLabel, { color: colors.textMuted }]}>{t("agent.cashCustomer")}</Text>
            <Text style={[styles.rowValue, { color: colors.text }]}>
              {national ? toMsisdn(national) : "—"}
            </Text>
          </View>
          <View style={styles.row}>
            <Text style={[styles.rowLabel, { color: colors.textMuted }]}>{t("agent.cashAmount")}</Text>
            <Text style={[styles.rowValue, { color: colors.ember }]}>ETB {formatETB(amountMinor)}</Text>
          </View>
          <View style={styles.row}>
            <Text style={[styles.rowLabel, { color: colors.textMuted }]}>{t("agent.cashSettlement")}</Text>
            <Text style={[styles.rowValue, { color: colors.text }]}>{t("agent.cashInstant")}</Text>
          </View>
        </Card>
      ) : null}

      <StatusButton
        status={status}
        onPress={onConfirmPress}
        successLabel={t("common.done")}
        errorLabel={t("common.retry")}
      >
        {t("agent.cashConfirmIn")}
      </StatusButton>

      <PopDialog
        visible={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title={t("agent.cashConfirmTitle")}
        message={t("agent.cashConfirmText", {
          amount: formatETB(amountMinor),
          phone: national ? toMsisdn(national) : "",
        })}
        actions={[
          { label: t("common.cancel"), onPress: () => setConfirmOpen(false) },
          { label: t("common.confirm"), tone: "primary", onPress: handleSubmit },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 14 },
  label: { fontSize: 13, fontWeight: "700", marginBottom: 8 },
  presets: { marginTop: 14 },
  summaryTitle: { fontSize: 15, fontWeight: "800", marginBottom: 10 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 5 },
  rowLabel: { fontSize: 13 },
  rowValue: { fontSize: 13.5, fontWeight: "800" },
});
