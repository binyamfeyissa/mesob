/**
 * Agent cash-out — Kinetik Phase 3. Three steps preserved exactly:
 * request OTP (validates customer) -> verify 6-digit code -> disburse.
 * API calls, idempotency key and offline-queue behaviour unchanged:
 * 4xx errors surface and are NOT enqueued; network failures enqueue.
 */
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import * as Clipboard from "expo-clipboard";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { CheckmarkCircle02Icon, Edit02Icon } from "@hugeicons/core-free-icons";
import { generateCaptureKey } from "../../sync/idempotency";
import { operationQueue } from "../../sync/queue";
import { apiFetch, ApiError, getAccessToken } from "../../api/client";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { MoneyField } from "../../components/kinetik/money-field";
import { CodeField } from "../../components/kinetik/code-field";
import { StatusButton, type ButtonStatus } from "../../components/kinetik/status-button";
import { NoticeBar } from "../../components/kinetik/notice-bar";
import { FilterChips } from "../../components/kinetik/filter-chips";
import { CopyChip } from "../../components/kinetik/copy-chip";
import {
  Card, PhoneField, StatusPill, formatETB, isValidEthiopianMobile, toMsisdn, useToast,
} from "../../components/mesob";
import { useT } from "../../i18n";

const PRESETS = [100, 500, 1000, 5000];

export function CashOutForm() {
  const t = useT();
  const toast = useToast();
  const { colors } = useKinetikTheme();
  const queryClient = useQueryClient();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [national, setNational] = useState("");
  const [amountMinor, setAmountMinor] = useState(0);
  const [authCode, setAuthCode] = useState("");
  const [cooldown, setCooldown] = useState(60);
  const [reqStatus, setReqStatus] = useState<ButtonStatus>("idle");
  const [status, setStatus] = useState<ButtonStatus>("idle");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [disburseResult, setDisburseResult] = useState<{
    fullMsisdn: string;
    amountMinor: number;
    txnId: string;
    isOffline?: boolean;
  } | null>(null);

  const parsedAmount = amountMinor / 100;

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    if (step === 2 && cooldown > 0) {
      timer = setInterval(() => setCooldown((prev) => Math.max(0, prev - 1)), 1000);
    }
    return () => clearInterval(timer);
  }, [step, cooldown]);

  const fail = (msg: string) => {
    setErrorMsg(msg);
    toast.show({ title: t("agent.cashFailedTitle"), description: msg, tone: "danger" });
  };

  const handleRequestOtp = async () => {
    setErrorMsg(null);
    const fullMsisdn = toMsisdn(national);
    if (!isValidEthiopianMobile(national)) { fail(t("agent.cashPhoneRequired")); return; }
    if (amountMinor <= 0) { fail(t("agent.cashAmountRequired")); return; }
    setReqStatus("loading");
    try {
      if (getAccessToken()) {
        await apiFetch("/agent/cash-out/otp", {
          method: "POST",
          body: JSON.stringify({ customer_msisdn: fullMsisdn }),
        });
      }
      setAuthCode("");
      setCooldown(60);
      setStep(2);
      setReqStatus("idle");
    } catch (e: unknown) {
      setReqStatus("error");
      setTimeout(() => setReqStatus("idle"), 1600);
      if (e instanceof ApiError && (e.status === 404 || e.code === "USER_NOT_FOUND")) {
        fail(t("agent.cashCustomerNotFound", { phone: fullMsisdn }));
      } else {
        fail(e instanceof Error && e.message ? e.message : t("agent.cashVerifyFailed"));
      }
    }
  };

  const handleResendOtp = async () => {
    if (cooldown > 0 || reqStatus === "loading") return;
    setErrorMsg(null);
    const fullMsisdn = toMsisdn(national);
    setReqStatus("loading");
    try {
      if (getAccessToken()) {
        await apiFetch("/agent/cash-out/otp", {
          method: "POST",
          body: JSON.stringify({ customer_msisdn: fullMsisdn }),
        });
      }
      setCooldown(60);
      setReqStatus("idle");
      toast.show({ title: t("agent.cashResend"), description: t("agent.cashCodeResent", { phone: fullMsisdn }), tone: "success" });
    } catch (e: unknown) {
      setReqStatus("idle");
      fail(e instanceof Error && e.message ? e.message : t("agent.cashResendFailed"));
    }
  };

  const handleConfirmDisbursal = async () => {
    setErrorMsg(null);
    const fullMsisdn = toMsisdn(national);
    if (!authCode || authCode.trim().length < 4) { fail(t("agent.cashCodeRequired")); return; }
    setStatus("loading");
    const captureKey = generateCaptureKey();
    try {
      if (getAccessToken()) {
        const res = await apiFetch<{ data?: { transaction_id?: string } }>("/agent/cash-out", {
          method: "POST",
          headers: { "Idempotency-Key": captureKey },
          body: JSON.stringify({
            user_msisdn: fullMsisdn,
            amount_minor: amountMinor,
            authorisation_code: authCode.trim(),
            captured_at: new Date().toISOString(),
          }),
        });
        setDisburseResult({
          fullMsisdn,
          amountMinor,
          txnId: res?.data?.transaction_id || captureKey.slice(0, 12).toUpperCase(),
          isOffline: false,
        });
        queryClient.invalidateQueries({ queryKey: ["agent-float"] });
        queryClient.invalidateQueries({ queryKey: ["agent-recent-transactions"] });
      } else {
        operationQueue.enqueue({
          id: captureKey,
          type: "CASH_OUT",
          payload: { user_msisdn: fullMsisdn, amount_minor: amountMinor, authorisation_code: authCode.trim() },
          capturedAt: new Date().toISOString(),
        });
        setDisburseResult({ fullMsisdn, amountMinor, txnId: captureKey.slice(0, 12), isOffline: true });
      }
      setStatus("idle");
      setStep(3);
    } catch (e: unknown) {
      if (e instanceof ApiError && e.status >= 400 && e.status < 500) {
        const rawMsg = e.message || t("agent.cashFailedTitle");
        const cleanMsg = rawMsg.includes(":") ? rawMsg.split(":").slice(1).join(":").trim() : rawMsg;
        setStatus("error");
        setTimeout(() => setStatus("idle"), 1600);
        fail(cleanMsg || rawMsg);
      } else {
        operationQueue.enqueue({
          id: captureKey,
          type: "CASH_OUT",
          payload: { user_msisdn: fullMsisdn, amount_minor: amountMinor, authorisation_code: authCode.trim() },
          capturedAt: new Date().toISOString(),
        });
        setDisburseResult({ fullMsisdn, amountMinor, txnId: captureKey.slice(0, 12), isOffline: true });
        setStatus("idle");
        setStep(3);
      }
    }
  };

  const handleReset = () => {
    setNational("");
    setAmountMinor(0);
    setAuthCode("");
    setErrorMsg(null);
    setDisburseResult(null);
    setStep(1);
  };

  const steps = [t("agent.cashStepRequest"), t("agent.cashStepVerify"), t("agent.cashStepDisburse")];

  return (
    <View style={styles.wrap}>
      <View style={[styles.stepRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        {steps.map((label, i) => {
          const active = step >= i + 1;
          return (
            <View
              key={label}
              style={[styles.stepBadge, active && { backgroundColor: colors.emberSoft }]}
            >
              <Text style={[styles.stepText, { color: active ? colors.ember : colors.textMuted }]}>
                {label}
              </Text>
            </View>
          );
        })}
      </View>

      {errorMsg ? <NoticeBar messages={[{ text: errorMsg }]} tone="neutral" /> : null}

      {step === 1 ? (
        <Card>
          <PhoneField
            label={t("agent.cashCustomerPhone")}
            value={national}
            onChangeText={(v) => { setNational(v); if (errorMsg) setErrorMsg(null); }}
          />
          <Text style={[styles.label, { color: colors.textMuted, marginTop: 18 }]}>
            {t("agent.cashAmount")}
          </Text>
          <MoneyField
            value={amountMinor}
            onChangeValue={(v) => { setAmountMinor(v); if (errorMsg) setErrorMsg(null); }}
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
          <StatusButton
            status={reqStatus}
            onPress={handleRequestOtp}
            successLabel={t("common.done")}
            errorLabel={t("common.retry")}
            style={styles.cta}
          >
            {t("agent.cashRequestOtp")}
          </StatusButton>
        </Card>
      ) : null}

      {step === 2 ? (
        <Card>
          <Text style={[styles.cardTitle, { color: colors.text }]}>{t("agent.cashEnterCode")}</Text>
          <Text style={[styles.cardSub, { color: colors.textMuted }]}>{t("agent.cashCodeSub")}</Text>

          <View style={[styles.summaryBox, { backgroundColor: colors.surfaceSunken }]}>
            <View style={styles.row}>
              <Text style={[styles.rowLabel, { color: colors.textMuted }]}>{t("agent.cashCustomer")}</Text>
              <Text style={[styles.rowValue, { color: colors.text }]}>{toMsisdn(national)}</Text>
            </View>
            <View style={styles.row}>
              <Text style={[styles.rowLabel, { color: colors.textMuted }]}>{t("agent.cashAmount")}</Text>
              <Text style={[styles.rowValue, { color: colors.ember }]}>ETB {formatETB(amountMinor)}</Text>
            </View>
            <Pressable onPress={() => setStep(1)} accessibilityRole="button" style={styles.editBtn}>
              <HugeiconsIcon icon={Edit02Icon} size={14} color={colors.ember} strokeWidth={1.8} />
              <Text style={[styles.editText, { color: colors.ember }]}>{t("agent.edit")}</Text>
            </Pressable>
          </View>

          <Text style={[styles.label, { color: colors.textMuted }]}>{t("agent.cashCodeLabel")}</Text>
          <CodeField
            value={authCode}
            onChangeText={(v) => { setAuthCode(v); if (errorMsg) setErrorMsg(null); }}
            length={6}
            autoFocus
            status={errorMsg ? "error" : "idle"}
            accessibilityLabel={t("agent.cashCodeLabel")}
          />

          <Pressable
            onPress={handleResendOtp}
            disabled={cooldown > 0 || reqStatus === "loading"}
            accessibilityRole="button"
            style={styles.resendBtn}
          >
            <Text style={[styles.resendText, { color: cooldown > 0 ? colors.textSubtle : colors.ember }]}>
              {cooldown > 0 ? t("agent.cashResendIn", { seconds: cooldown }) : t("agent.cashResend")}
            </Text>
          </Pressable>

          <StatusButton
            status={status}
            onPress={handleConfirmDisbursal}
            successLabel={t("common.done")}
            errorLabel={t("common.retry")}
          >
            {t("agent.cashConfirmOut")}
          </StatusButton>
        </Card>
      ) : null}

      {step === 3 && disburseResult ? (
        <Card>
            <View style={styles.successHead}>
              <HugeiconsIcon icon={CheckmarkCircle02Icon} size={48} color={colors.success} strokeWidth={1.6} />
              <Text style={[styles.successAmount, { color: colors.text }]}>
                ETB {formatETB(disburseResult.amountMinor)}
              </Text>
              <Text style={[styles.cardTitle, { color: colors.text }]}>
                {disburseResult.isOffline ? t("agent.cashQueuedTitle") : t("agent.cashOutSuccess")}
              </Text>
              <Text style={[styles.cardSub, { color: colors.textMuted, textAlign: "center" }]}>
                {disburseResult.isOffline
                  ? t("agent.cashQueuedOffline")
                  : t("agent.cashOutSuccessSub", { phone: disburseResult.fullMsisdn })}
              </Text>
            </View>
            {disburseResult.isOffline ? (
              <NoticeBar messages={[{ text: t("agent.syncQueueSub") }]} style={styles.notice} />
            ) : null}
            <View style={styles.row}>
              <Text style={[styles.rowLabel, { color: colors.textMuted }]}>{t("agent.cashTxnId")}</Text>
              <CopyChip
                value={disburseResult.txnId}
                label={t("agent.cashCopyTxn")}
                onCopy={(v) => Clipboard.setStringAsync(v)}
              />
            </View>
            <View style={styles.row}>
              <Text style={[styles.rowLabel, { color: colors.textMuted }]}>{t("agent.cashCustomer")}</Text>
              <Text style={[styles.rowValue, { color: colors.text }]}>{disburseResult.fullMsisdn}</Text>
            </View>
            <View style={styles.row}>
              <Text style={[styles.rowLabel, { color: colors.textMuted }]}>{t("agent.status")}</Text>
              <StatusPill
                label={disburseResult.isOffline ? t("agent.cashQueuedTitle") : t("agent.cashCompleted")}
                tone={disburseResult.isOffline ? "warning" : "success"}
              />
            </View>
            <StatusButton status="idle" onPress={handleReset} style={styles.cta}>
              {t("common.done")}
            </StatusButton>
          </Card>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 14 },
  stepRow: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    borderRadius: 16, borderWidth: 1, padding: 8, gap: 6,
  },
  stepBadge: { borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 },
  stepText: { fontSize: 11.5, fontWeight: "800" },
  label: { fontSize: 13, fontWeight: "700", marginBottom: 8 },
  presets: { marginTop: 14 },
  cta: { marginTop: 18 },
  cardTitle: { fontSize: 17, fontWeight: "800" },
  cardSub: { fontSize: 12.5, marginTop: 4, lineHeight: 18 },
  summaryBox: { borderRadius: 14, padding: 14, marginVertical: 16, gap: 4 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 5 },
  rowLabel: { fontSize: 13 },
  rowValue: { fontSize: 13.5, fontWeight: "800" },
  editBtn: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-end", marginTop: 4, padding: 4 },
  editText: { fontSize: 12, fontWeight: "700" },
  resendBtn: { alignItems: "center", paddingVertical: 14 },
  resendText: { fontSize: 13, fontWeight: "700" },
  successHead: { alignItems: "center", gap: 6, marginBottom: 12 },
  successAmount: { fontSize: 32, fontWeight: "900", letterSpacing: -0.6 },
  notice: { marginBottom: 12 },
});
