/**
 * Apply for a loan — Kinetik wizard. Same API as before:
 * GET /loans/eligibility (ceiling), POST /loans/apply
 * { amount_minor, term_days, purpose } with Idempotency-Key.
 * Purpose is a categorical field, so it is a QuestionDeck choice, not
 * free text. The server can answer DECLINED with HTTP 201 — only an
 * APPROVED decision shows success/confetti. No PIN step existed here.
 */
import React, { useMemo, useState } from "react";
import { Keyboard, StyleSheet, Text, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@mesob/api/client";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { Alert01Icon, CheckmarkCircle02Icon } from "@hugeicons/core-free-icons";
import { generateCaptureKey } from "../../../../../src/sync/idempotency";
import { useKinetikTheme } from "../../../../../src/lib/kinetik/tokens/theme";
import { QuestionDeck } from "../../../../../src/components/kinetik/question-deck";
import { MoneyField } from "../../../../../src/components/kinetik/money-field";
import { ElasticSlider } from "../../../../../src/components/kinetik/elastic-slider";
import { ChoiceCards } from "../../../../../src/components/kinetik/choice-cards";
import { StatusButton, type ButtonStatus } from "../../../../../src/components/kinetik/status-button";
import { ConfettiBurst } from "../../../../../src/components/kinetik/confetti-burst";
import { NoticeBar } from "../../../../../src/components/kinetik/notice-bar";
import {
  Card, Header, MesobRow, Screen, useToast,
} from "../../../../../src/components/mesob";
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
  onCancel, onComplete,
}: {
  onCancel: () => void;
  onComplete: () => void;
}) {
  const t = useT();
  const { colors } = useKinetikTheme();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [purpose, setPurpose] = useState<string>("");
  const [amountMinor, setAmountMinor] = useState(0);
  const [duration, setDuration] = useState<number>(30);
  const [result, setResult] = useState<ApplyResult["data"]>(undefined);
  const [btnStatus, setBtnStatus] = useState<ButtonStatus>("idle");

  const eligibility = useQuery({
    queryKey: ["loan-eligibility"],
    queryFn: () => apiFetch<{ data: Eligibility }>("/loans/eligibility"),
  });
  const ceilingMinor = eligibility.data?.data?.ceiling_minor ?? 0;
  // Server fee: amount_minor / 20 (5%, integer minor units).
  const feeMinor = Math.floor(amountMinor / 20);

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
      setStep(4);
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

  const handleNextAmount = () => {
    Keyboard.dismiss();
    if (amountMinor <= 0) {
      toast.show({ title: t("loans.invalidAmount"), tone: "warning" });
      return;
    }
    if (amountMinor > ceilingMinor) {
      toast.show({
        title: t("loans.maxAmount", { amount: etb(ceilingMinor).replace("ETB ", "") }),
        tone: "warning",
      });
      return;
    }
    setBtnStatus("idle");
    setStep(3);
  };

  const back = () => (step > 1 && step < 4 ? setStep((step - 1) as 1 | 2 | 3) : onCancel());

  if (eligibility.isLoading) {
    return (
      <Screen>
        <Header title={t("loans.applyTitle")} onBack={onCancel} />
        <LoanSkeleton label={t("loans.loading")} />
      </Screen>
    );
  }

  if (step === 1) {
    return (
      <Screen>
        <Header title={t("loans.applyTitle")} onBack={onCancel} />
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
        <QuestionDeck
          questionLabel={t("common.question")}
          questions={[{
            id: "purpose",
            title: t("loans.purposeQuestion"),
            options: purposeOptions.map((p) => p.label),
            hint: t("loans.selectOne"),
          }]}
          nextLabel={t("loans.next")}
          finishLabel={t("loans.continue")}
          backLabel={t("loans.back")}
          onClose={onCancel}
          onComplete={(answers) => {
            const picked = purposeOptions.find((p) => p.label === answers.purpose);
            if (!picked) return;
            setPurpose(picked.id);
            setStep(2);
          }}
        />
      </Screen>
    );
  }

  if (step === 2) {
    const sliderStep = ceilingMinor >= 100_000 ? 10_000 : 100;
    return (
      <Screen>
        <Header title={t("loans.amountLabel")} onBack={back} />
        <Text style={[styles.question, { color: colors.text }]}>{t("loans.amountQuestion")}</Text>
        <Text style={[styles.sub, { color: colors.textMuted }]}>
          {t("loans.borrowUpTo", { amount: etb(ceilingMinor).replace("ETB ", "") })}
        </Text>
        <Gap h={20} />
        <Card>
          <MoneyField
            value={amountMinor}
            onChangeValue={setAmountMinor}
            label={t("loans.amountLabel")}
            currency="ETB"
            max={ceilingMinor > 0 ? ceilingMinor : undefined}
          />
          {ceilingMinor > 0 ? (
            <>
              <Gap h={18} />
              <ElasticSlider
                value={amountMinor}
                onValueChange={(v) => setAmountMinor(Math.round(v))}
                min={0}
                max={ceilingMinor}
                step={sliderStep}
                label={t("loans.amountLabel")}
                showLabel={false}
                formatValue={(v) => etb(v)}
              />
            </>
          ) : (
            <>
              <Gap />
              <NoticeBar messages={[{ text: t("loans.notEligible") }]} tone="neutral" />
            </>
          )}
        </Card>
        <Gap h={22} />
        <Text style={[styles.label, { color: colors.text }]}>{t("loans.duration")}</Text>
        <ChoiceCards
          options={TERMS.map((d) => ({ value: String(d), title: t("loans.days", { days: d }) }))}
          value={String(duration)}
          onValueChange={(v) => setDuration(Number(v))}
          accessibilityLabel={t("loans.duration")}
        />
        <Gap h={24} />
        <PrimaryButton
          label={t("loans.continue")}
          disabled={amountMinor <= 0}
          onPress={handleNextAmount}
        />
      </Screen>
    );
  }

  if (step === 3) {
    return (
      <Screen>
        <Header title={t("loans.reviewTitle")} onBack={back} />
        <Text style={[styles.question, { color: colors.text }]}>{t("loans.confirmTitle")}</Text>
        <Gap h={18} />
        <View style={{ gap: 10 }}>
          <MesobRow title={t("loans.loanAmount")} trailing={<Text style={[styles.value, { color: colors.text }]}>{etb(amountMinor, 2)}</Text>} />
          <MesobRow title={t("loans.duration")} trailing={<Text style={[styles.value, { color: colors.text }]}>{t("loans.days", { days: duration })}</Text>} />
          <MesobRow title={t("loans.purpose")} trailing={<Text style={[styles.value, { color: colors.text }]}>{purposeLabel(t, purpose)}</Text>} />
          <MesobRow title={t("loans.fee")} trailing={<Text style={[styles.value, { color: colors.text }]}>{etb(feeMinor, 2)}</Text>} />
          <MesobRow
            title={t("loans.totalRepayment")}
            trailing={<Text style={[styles.value, { color: colors.azure }]}>{etb(amountMinor + feeMinor, 2)}</Text>}
          />
        </View>
        <Text style={[styles.sub, { color: colors.textMuted, textAlign: "center", marginTop: 18 }]}>
          {t("loans.termsText")}
        </Text>
        <Gap h={24} />
        <StatusButton
          status={applyMutation.isPending ? "loading" : btnStatus}
          successLabel={t("loans.approvedTitle")}
          errorLabel={t("loans.retry")}
          onPress={() => {
            if (applyMutation.isPending) return;
            setBtnStatus("loading");
            applyMutation.mutate();
          }}
        >
          {t("loans.confirmApply")}
        </StatusButton>
      </Screen>
    );
  }

  const approved = result?.decision === "APPROVED";
  return (
    <Screen scroll={false}>
      <ConfettiBurst trigger={approved ? "approved" : undefined} style={{ flex: 1 }}>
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

const styles = StyleSheet.create({
  question: { fontSize: 24, fontWeight: "800", letterSpacing: -0.4 },
  sub: { fontSize: 14, lineHeight: 20, marginTop: 6 },
  label: { fontSize: 16, fontWeight: "700", marginBottom: 12 },
  value: { fontSize: 15, fontWeight: "700" },
  successWrap: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 24, gap: 14 },
  successTitle: { fontSize: 28, fontWeight: "800", textAlign: "center" },
  successText: { fontSize: 15, lineHeight: 22, textAlign: "center" },
});
