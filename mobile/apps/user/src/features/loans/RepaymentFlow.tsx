/**
 * Repay a loan — Kinetik MorphSheet flow, typed MoneyField only (no
 * slider), Steps Bar + Tip Bubble review, PIN + StatusButton, confetti
 * on success.
 * Same logic as before:
 * amount (<= outstanding) -> review -> 6-digit PIN (verifyPin) ->
 * POST /loans/:id/repay { amount_minor } with Idempotency-Key.
 * Errors shown as toasts; PIN entry uses PinPad/PinDots.
 */
import React, { useEffect, useState } from "react";
import { Keyboard, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@mesob/api/client";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { CheckmarkCircle02Icon, Wallet01Icon } from "@hugeicons/core-free-icons";
import { verifyPin } from "../../../../../src/utils/pin";
import { generateCaptureKey } from "../../../../../src/sync/idempotency";
import { useKinetikTheme } from "../../../../../src/lib/kinetik/tokens/theme";
import { MorphSheet } from "../../../../../src/components/kinetik/morph-sheet";
import { MoneyField } from "../../../../../src/components/kinetik/money-field";
import { TipBubble } from "../../../../../src/components/kinetik/tip-bubble";
import { compactCount } from "../../../../../src/components/kinetik/steps-bar";
import { StatusButton, type ButtonStatus } from "../../../../../src/components/kinetik/status-button";
import {
  Card, PageHeader, PaySuccessConfetti, PinDots, PinPad, Screen, useToast,
} from "../../../../../src/components/mesob";
import { useT } from "../../../../../src/i18n";
import { Gap, LoanStepsBar, PrimaryButton, etb } from "./shared";

export function RepaymentFlow({
  loanId, outstandingMinor, onCancel, onComplete,
}: {
  loanId: string;
  outstandingMinor: number;
  onCancel: () => void;
  onComplete: () => void;
}) {
  const t = useT();
  const { colors } = useKinetikTheme();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [open, setOpen] = useState(true);
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [amountMinor, setAmountMinor] = useState(0);
  const [pin, setPin] = useState("");
  const [pinError, setPinError] = useState(false);
  const [btnStatus, setBtnStatus] = useState<ButtonStatus>("idle");
  const [payTipOpen, setPayTipOpen] = useState(true);
  // ConfettiBurst ignores its first trigger value, so arm it after the
  // success step mounts instead of mounting with the trigger already set.
  const [confetti, setConfetti] = useState<string | undefined>(undefined);
  useEffect(() => {
    if (step !== 4) return;
    const id = setTimeout(() => setConfetti("repaid"), 80);
    return () => clearTimeout(id);
  }, [step]);

  const repayMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/loans/${loanId}/repay`, {
        method: "POST",
        headers: { "Idempotency-Key": `repay-${generateCaptureKey()}` },
        body: JSON.stringify({ amount_minor: amountMinor }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["loans"] });
      setBtnStatus("success");
      setStep(4);
      toast.show({ title: t("loans.paymentSuccessful"), tone: "success" });
    },
    onError: (err: Error) => {
      setBtnStatus("error");
      toast.show({ title: t("loans.repayFailed"), description: err.message, tone: "danger" });
    },
  });

  const handleNextAmount = () => {
    Keyboard.dismiss();
    if (amountMinor <= 0) {
      toast.show({ title: t("loans.invalidAmount"), tone: "warning" });
      return;
    }
    if (amountMinor > outstandingMinor) {
      toast.show({
        title: t("loans.maxAmount", { amount: etb(outstandingMinor).replace("ETB ", "") }),
        tone: "warning",
      });
      return;
    }
    setStep(2);
  };

  const handleSubmitPin = async () => {
    if (pin.length < 6) {
      toast.show({ title: t("loans.pinIncomplete"), tone: "warning" });
      return;
    }
    const pinOk = await verifyPin(pin);
    if (!pinOk) {
      setPinError(true);
      setPin("");
      toast.show({ title: t("loans.pinIncorrect"), tone: "danger" });
      return;
    }
    setBtnStatus("loading");
    repayMutation.mutate();
  };

  const back = () => {
    if (step > 1 && step < 4) setStep((step - 1) as 1 | 2 | 3);
    else onCancel();
  };

  const sheetHeader = (title: string) => (
    <PageHeader title={title} onBack={back} backLabel={t("loans.back")} style={styles.sheetHeader} />
  );

  const quick = [0.25, 0.5, 1].map((f) => Math.round(outstandingMinor * f));

  const sheetBody = (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 36 }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {step === 1 ? (
        <>
          {sheetHeader(t("loans.repayTitle"))}
          <Text style={[styles.question, { color: colors.text }]}>{t("loans.repayQuestion")}</Text>
          <Text style={[styles.sub, { color: colors.textMuted }]}>
            {t("loans.outstandingBalance", { amount: etb(outstandingMinor, 2).replace("ETB ", "") })}
          </Text>
          <Gap h={20} />
          <Card>
            {/* Typed only, no slider. 32pt keeps the amount inside the sheet. */}
            <MoneyField
              value={amountMinor}
              onChangeValue={setAmountMinor}
              label={t("loans.amountToRepay")}
              currency="ETB "
              max={outstandingMinor > 0 ? outstandingMinor : undefined}
              error={
                amountMinor > outstandingMinor && outstandingMinor > 0
                  ? t("loans.maxAmount", { amount: etb(outstandingMinor).replace("ETB ", "") })
                  : undefined
              }
              textStyle={{ fontSize: 32 }}
            />
          </Card>
          <Gap h={16} />
          {/* Three equal-width quick amounts; the picked one fills azure.
              k-format labels so every button fits its third of the row. */}
          <View style={styles.quickRow}>
            {quick.map((val, i) => {
              if (val <= 0) return null;
              const selected = amountMinor === val;
              return (
                <Pressable
                  key={i}
                  onPress={() => setAmountMinor(val)}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  style={[
                    styles.quickBtn,
                    {
                      backgroundColor: selected ? colors.azure : colors.azureSoft,
                      borderColor: selected ? colors.azure : colors.border,
                    },
                  ]}
                >
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.7}
                    style={[styles.quickText, { color: selected ? colors.onAzure : colors.azure }]}
                  >
                    {i === 2 ? t("loans.full") : `ETB ${compactCount(val / 100)}`}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Gap h={24} />
          <PrimaryButton
            label={t("loans.continue")}
            disabled={amountMinor <= 0}
            onPress={handleNextAmount}
          />
        </>
      ) : step === 2 ? (
        <>
          {sheetHeader(t("loans.reviewRepayment"))}
          <LoanStepsBar
            t={t}
            paidMinor={amountMinor}
            remainingMinor={Math.max(outstandingMinor - amountMinor, 0)}
            totalMinor={outstandingMinor}
            accessibilityLabel={t("loans.reviewRepayment")}
          />
          <Gap h={20} />
          {/* What-to-pay as one Tip Bubble. No payment-method text, no
              summary cards. Open by default; wrapper reserves its height. */}
          <View style={{ minHeight: payTipOpen ? 142 : 44 }}>
            <TipBubble
              placement="bottom"
              align="start"
              width={300}
              duration={0}
              open={payTipOpen}
              onOpenChange={setPayTipOpen}
              accessibilityLabel={t("loans.paymentAmount")}
              content={t("loans.payTip", {
                amount: etb(amountMinor, 2).replace("ETB ", ""),
                remaining: etb(Math.max(outstandingMinor - amountMinor, 0), 2).replace("ETB ", ""),
              })}
            >
              <View style={styles.tipAnchor}>
                <HugeiconsIcon
                  icon={CheckmarkCircle02Icon}
                  size={20}
                  color={colors.azure}
                  strokeWidth={1.8}
                />
                <Text style={[styles.tipAnchorText, { color: colors.text }]}>
                  {t("loans.paymentAmount")}: {etb(amountMinor, 2)}
                </Text>
              </View>
            </TipBubble>
          </View>
          <Gap h={12} />
          <PrimaryButton label={t("loans.confirmRepayment")} onPress={() => setStep(3)} />
        </>
      ) : step === 3 ? (
        <>
          {sheetHeader(t("loans.enterPin"))}
          <Text style={[styles.question, { color: colors.text }]}>{t("loans.pinTitle")}</Text>
          <Text style={[styles.sub, { color: colors.textMuted }]}>{t("loans.pinSubtitle")}</Text>
          <PinDots length={6} filled={pin.length} error={pinError} />
          <PinPad
            deleteLabel={t("loans.delete")}
            disabled={repayMutation.isPending}
            onDigit={(d) => {
              setPinError(false);
              setPin((p) => (p.length < 6 ? p + d : p));
            }}
            onDelete={() => setPin((p) => p.slice(0, -1))}
          />
          <Gap h={24} />
          <StatusButton
            status={repayMutation.isPending ? "loading" : btnStatus}
            successLabel={t("loans.paymentSuccessful")}
            errorLabel={t("loans.retry")}
            disabled={pin.length < 6}
            onPress={handleSubmitPin}
          >
            {t("loans.submit")}
          </StatusButton>
        </>
      ) : (
        <PaySuccessConfetti trigger={confetti ?? ""}>
        <View style={styles.successWrap}>
          <HugeiconsIcon icon={CheckmarkCircle02Icon} size={80} color={colors.success} strokeWidth={1.4} />
          <Text style={[styles.successTitle, { color: colors.text }]}>{t("loans.paymentSuccessful")}</Text>
          <Text style={[styles.successText, { color: colors.textMuted }]}>
            {t("loans.paymentSuccessfulText", { amount: etb(amountMinor).replace("ETB ", "") })}
          </Text>
          <Gap h={10} />
          <View style={{ alignSelf: "stretch" }}>
            <PrimaryButton label={t("loans.backToLoans")} onPress={onComplete} />
          </View>
        </View>
        </PaySuccessConfetti>
      )}
    </ScrollView>
  );

  return (
    <MorphSheet
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) onCancel();
      }}
      snapPoints={[0.92]}
      accessibilityLabel={t("loans.repayTitle")}
      // No white glow around the sheet: drop the shared shadow + hairline.
      sheetStyle={{ boxShadow: "none", borderColor: "transparent" }}
      sheet={sheetBody}
    >
      <Screen scroll={false}>
        <View style={styles.behind}>
          <HugeiconsIcon icon={Wallet01Icon} size={44} color={colors.azure} strokeWidth={1.5} />
          <Text style={[styles.behindAmount, { color: colors.text }]}>
            {etb(outstandingMinor, 2)}
          </Text>
          <Text style={[styles.sub, { color: colors.textMuted }]}>{t("loans.outstanding")}</Text>
        </View>
      </Screen>
    </MorphSheet>
  );
}

const styles = StyleSheet.create({
  behind: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8 },
  behindAmount: { fontSize: 30, fontWeight: "800", letterSpacing: -0.5 },
  sheetHeader: { paddingVertical: 14, marginBottom: 0 },
  question: { fontSize: 24, fontWeight: "800", letterSpacing: -0.4 },
  sub: { fontSize: 14, lineHeight: 20, marginTop: 6 },
  tipAnchor: { flexDirection: "row", alignItems: "center", gap: 8 },
  tipAnchorText: { fontSize: 16, fontWeight: "800", letterSpacing: -0.3 },
  quickRow: { flexDirection: "row", gap: 10 },
  quickBtn: {
    flex: 1, minHeight: 44, paddingVertical: 9, paddingHorizontal: 6,
    borderRadius: 999, borderWidth: 1, alignItems: "center", justifyContent: "center",
  },
  quickText: { fontSize: 14, fontWeight: "700" },
  successWrap: { alignItems: "center", paddingTop: 48, paddingHorizontal: 12, gap: 14 },
  successTitle: { fontSize: 28, fontWeight: "800", textAlign: "center" },
  successText: { fontSize: 15, lineHeight: 22, textAlign: "center" },
});
