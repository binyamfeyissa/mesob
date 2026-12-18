/**
 * Apply for a loan — ONE Question Deck from first question to review.
 * Purpose (choice) -> amount (typed MoneyField only, no slider/picker)
 * -> duration (choice) -> review (StatusButton) all live inside the same
 * deck card, so the deck never disappears mid-flow. Same API as before:
 * GET /loans/eligibility (ceiling), POST /loans/apply
 * { amount_minor, term_days, purpose } with Idempotency-Key.
 * The server can answer DECLINED with HTTP 201 — only an APPROVED
 * decision shows success/confetti. No PIN step existed here.
 */
import React, { useEffect, useMemo, useState } from "react";
import {
  Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View,
} from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@mesob/api/client";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { Alert01Icon, CheckmarkCircle02Icon } from "@hugeicons/core-free-icons";
import { generateCaptureKey } from "../../../../../src/sync/idempotency";
import { useKinetikTheme } from "../../../../../src/lib/kinetik/tokens/theme";
import { QuestionDeck } from "../../../../../src/components/kinetik/question-deck";
import { MoneyField } from "../../../../../src/components/kinetik/money-field";
import { StatusButton, type ButtonStatus } from "../../../../../src/components/kinetik/status-button";
import { ConfettiBurst } from "../../../../../src/components/kinetik/confetti-burst";
import { NoticeBar } from "../../../../../src/components/kinetik/notice-bar";
import { Screen, TAB_BAR_CLEARANCE, useToast } from "../../../../../src/components/mesob";
import { useT } from "../../../../../src/i18n";
import {
  Gap, LoanSkeleton, PrimaryButton, etb, fmtDate, purposeLabel, type Eligibility,
} from "./shared";

interface ApplyResult {
  data?: {
    decision?: string;
    principal_minor?: number;
    fee_minor?: number;
    due_date?: string;
    reasons?: string[];
  };
}

const PURPOSE_IDS = ["Business", "Personal", "Emergency", "Education"] as const;
const TERMS = [15, 30, 60] as const;

export function ApplyLoanFlow({
  onComplete,
}: {
  onCancel: () => void;
  onComplete: () => void;
}) {
  const t = useT();
  const { colors } = useKinetikTheme();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [purpose, setPurpose] = useState<string>("");
  const [amountMinor, setAmountMinor] = useState(0);
  const [duration, setDuration] = useState<number>(0);
  const [result, setResult] = useState<ApplyResult["data"]>(undefined);
  const [done, setDone] = useState(false);
  const [btnStatus, setBtnStatus] = useState<ButtonStatus>("idle");
  // Keyboard-aware deck: track the real keyboard height and shrink the
  // deck by exactly that much, so the amount chips and the Next button
  // always sit above the keyboard instead of under it. iOS gets manual
  // padding (KeyboardAvoidingView padding under-shrinks inside the
  // non-scrolling Screen); Android resizes via KAV "height" below.
  const [kbHeight, setKbHeight] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow",
      (e) => setKbHeight(e.endCoordinates?.height ?? 0),
    );
    const hide = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide",
      () => setKbHeight(0),
    );
    return () => { show.remove(); hide.remove(); };
  }, []);
  const kbVisible = kbHeight > 0;
  // ConfettiBurst ignores its first trigger value; arm it after mount.
  const [confetti, setConfetti] = useState<string | undefined>(undefined);
  useEffect(() => {
    if (!done || result?.decision !== "APPROVED") return;
    const id = setTimeout(() => setConfetti("approved"), 80);
    return () => clearTimeout(id);
  }, [done, result]);

  const eligibility = useQuery({
    queryKey: ["loan-eligibility"],
    queryFn: () => apiFetch<{ data: Eligibility }>("/loans/eligibility"),
  });
  const ceilingMinor = eligibility.data?.data?.ceiling_minor ?? 0;
  // Server fee: amount_minor / 20 (5%, integer minor units).
  const feeMinor = Math.floor(amountMinor / 20);
  const amountValid = amountMinor > 0 && ceilingMinor > 0 && amountMinor <= ceilingMinor;

  const applyMutation = useMutation({
    mutationFn: () =>
      apiFetch<ApplyResult>("/loans/apply", {
        method: "POST",
        headers: { "Idempotency-Key": `apply-${generateCaptureKey()}` },
        body: JSON.stringify({
          amount_minor: amountMinor,
          term_days: duration,
          purpose,
        }),
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["loans"] });
      setResult(res?.data);
      setBtnStatus(res?.data?.decision === "APPROVED" ? "success" : "error");
      setDone(true);
    },
    onError: (err: Error) => {
      setBtnStatus("error");
      toast.show({ title: t("loans.applyFailed"), description: err.message, tone: "danger" });
    },
  });

  const purposeOptions = useMemo(
    () => PURPOSE_IDS.map((id) => ({ id, label: purposeLabel(t, id) })),
    [t],
  );
  const termOptions = useMemo(
    () => TERMS.map((d) => ({ days: d, label: t("loans.days", { days: d }) })),
    [t],
  );

  if (eligibility.isLoading) {
    return (
      <Screen>
        <Text style={[styles.title, { color: colors.text }]}>{t("loans.applyTitle")}</Text>
        <Gap h={18} />
        <LoanSkeleton label={t("loans.loading")} />
      </Screen>
    );
  }

  if (done) {
    const approved = result?.decision === "APPROVED";
    return (
      <Screen scroll={false}>
        <ConfettiBurst trigger={confetti} style={{ flex: 1 }}>
          <View style={styles.successWrap}>
            <HugeiconsIcon
              icon={approved ? CheckmarkCircle02Icon : Alert01Icon}
              size={80}
              color={approved ? colors.success : colors.warning}
              strokeWidth={1.4}
            />
            <Text style={[styles.successTitle, { color: colors.text }]}>
              {approved ? t("loans.approvedTitle") : t("loans.declinedTitle")}
            </Text>
            <Text style={[styles.successText, { color: colors.textMuted }]}>
              {approved
                ? t("loans.approvedText", {
                    amount: etb(result?.principal_minor ?? amountMinor).replace("ETB ", ""),
                  })
                : result?.reasons?.length
                  ? result.reasons.join("\n")
                  : t("loans.declinedText")}
            </Text>
            {approved && result?.due_date ? (
              <Text style={[styles.successText, { color: colors.textMuted }]}>
                {t("loans.dueOn", { date: fmtDate(result.due_date) })}
              </Text>
            ) : null}
          </View>
        </ConfettiBurst>
        <PrimaryButton label={t("loans.goDashboard")} onPress={onComplete} />
        <Gap h={28} />
      </Screen>
    );
  }

  const reviewRow = (label: string, value: string, strong = false) => (
    <View style={styles.reviewRow}>
      <Text style={[styles.reviewLabel, { color: colors.textMuted }]}>{label}</Text>
      <Text style={[styles.reviewValue, { color: strong ? colors.azure : colors.text }]}>
        {value}
      </Text>
    </View>
  );

  return (
    <Screen scroll={false}>
      <Text style={[styles.title, { color: colors.text }]}>{t("loans.applyTitle")}</Text>
      <Gap h={14} />
      {eligibility.isError ? (
        <>
          <NoticeBar
            messages={[{
              text: t("loans.creditUnavailableTitle"),
              action: { label: t("loans.retry"), onPress: () => eligibility.refetch() },
            }]}
            leading={<HugeiconsIcon icon={Alert01Icon} size={18} color={colors.warning} strokeWidth={1.8} />}
          />
          <Gap />
        </>
      ) : null}

      <KeyboardAvoidingView
        style={{ flex: 1, paddingBottom: Platform.OS === "ios" ? kbHeight : 0 }}
        behavior={Platform.OS === "android" ? "height" : undefined}
      >
      <QuestionDeck
        fill
        bottomClearance={kbVisible ? 8 : TAB_BAR_CLEARANCE}
        questionLabel={t("common.question")}
        accent={colors.azure}
        nextLabel={t("loans.next")}
        finishLabel={t("loans.continue")}
        backLabel={t("loans.back")}
        onAnswersChange={(answers) => {
          Keyboard.dismiss();
          const pickedPurpose = purposeOptions.find((p) => p.label === answers.purpose);
          if (pickedPurpose) setPurpose(pickedPurpose.id);
          const pickedTerm = termOptions.find((o) => o.label === answers.duration);
          if (pickedTerm) setDuration(pickedTerm.days);
        }}
        onComplete={() => {
          /* Review card carries its own StatusButton submit. */
        }}
        questions={[
          {
            id: "purpose",
            title: t("loans.purposeQuestion"),
            options: purposeOptions.map((p) => p.label),
            hint: t("loans.selectOne"),
          },
          {
            id: "amount",
            title: t("loans.amountQuestion"),
            valid: amountValid,
            content: (
              // Scrollable so the quick-amount chips are never trapped
              // under the keyboard when the deck card shrinks.
              <ScrollView
                style={styles.deckScroll}
                contentContainerStyle={{ paddingBottom: 8 }}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                <Text style={[styles.sub, { color: colors.textMuted }]}>
                  {ceilingMinor > 0
                    ? t("loans.borrowUpTo", { amount: etb(ceilingMinor).replace("ETB ", "") })
                    : t("loans.notEligible")}
                </Text>
                <Gap h={16} />
                {/* Typed only. 32pt keeps "ETB 1,000,000.00" inside the card. */}
                <MoneyField
                  value={amountMinor}
                  onChangeValue={setAmountMinor}
                  label={t("loans.amountLabel")}
                  currency="ETB "
                  autoFocus
                  max={ceilingMinor > 0 ? ceilingMinor : undefined}
                  quickAmounts={[1_000_00, 5_000_00, 10_000_00, ceilingMinor]}
                  error={
                    amountMinor > 0 && ceilingMinor > 0 && amountMinor > ceilingMinor
                      ? t("loans.maxAmount", { amount: etb(ceilingMinor).replace("ETB ", "") })
                      : undefined
                  }
                  textStyle={{ fontSize: 32 }}
                />
                <Text style={[styles.hint, { color: colors.textSubtle }]}>
                  {t("loans.amountHint")}
                </Text>
              </ScrollView>
            ),
          },
          {
            id: "duration",
            title: t("loans.durationQuestion"),
            options: termOptions.map((o) => o.label),
            hint: t("loans.selectOne"),
          },
          {
            id: "review",
            title: t("loans.confirmTitle"),
            hideActions: true,
            content: ({ back }) => (
              <ScrollView
                style={styles.deckScroll}
                contentContainerStyle={{ paddingBottom: 8 }}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                {reviewRow(t("loans.loanAmount"), etb(amountMinor, 2))}
                {reviewRow(t("loans.duration"), t("loans.days", { days: duration }))}
                {reviewRow(t("loans.purpose"), purposeLabel(t, purpose))}
                {reviewRow(t("loans.fee"), etb(feeMinor, 2))}
                {reviewRow(t("loans.totalRepayment"), etb(amountMinor + feeMinor, 2), true)}
                <Text style={[styles.terms, { color: colors.textMuted }]}>
                  {t("loans.termsText")}
                </Text>
                <Gap h={18} />
                <StatusButton
                  status={applyMutation.isPending ? "loading" : btnStatus}
                  successLabel={t("loans.approvedTitle")}
                  errorLabel={t("loans.retry")}
                  disabled={!purpose || !amountValid || !duration}
                  onPress={() => {
                    if (applyMutation.isPending) return;
                    Keyboard.dismiss();
                    setBtnStatus("loading");
                    applyMutation.mutate();
                  }}
                >
                  {t("loans.confirmApply")}
                </StatusButton>
                <Pressable
                  onPress={back}
                  disabled={applyMutation.isPending}
                  accessibilityRole="button"
                  accessibilityLabel={t("loans.back")}
                  style={{ alignItems: "center", paddingVertical: 12 }}
                >
                  <Text style={{ color: colors.azure, fontWeight: "700", fontSize: 15 }}>
                    {t("loans.back")}
                  </Text>
                </Pressable>
              </ScrollView>
            ),
          },
        ]}
      />
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  deckScroll: { flexShrink: 1, minHeight: 0 },
  title: { fontSize: 26, fontWeight: "800", letterSpacing: -0.5 },
  sub: { fontSize: 14, lineHeight: 20 },
  hint: { fontSize: 12.5, marginTop: 10 },
  reviewRow: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingVertical: 10, gap: 12,
  },
  reviewLabel: { fontSize: 14, fontWeight: "600", flexShrink: 1 },
  reviewValue: { fontSize: 15, fontWeight: "800", textAlign: "right" },
  terms: { fontSize: 13, lineHeight: 19, textAlign: "center", marginTop: 12 },
  successWrap: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 24, gap: 14 },
  successTitle: { fontSize: 28, fontWeight: "800", textAlign: "center" },
  successText: { fontSize: 15, lineHeight: 22, textAlign: "center" },
});
