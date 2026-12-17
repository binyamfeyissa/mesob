/**
 * Agent customer onboarding — Kinetik Phase 3 wizard:
 * phone -> preferred language (QuestionDeck, real preferred_lang field)
 * -> OTP CodeField -> done. API calls preserved. OTP verification errors
 * are surfaced via toast + inline notice and do NOT advance the wizard
 * (the old flow swallowed verify errors and showed fake success).
 */
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { CheckmarkCircle02Icon, Edit02Icon } from "@hugeicons/core-free-icons";
import { apiFetch } from "../../api/client";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { CodeField } from "../../components/kinetik/code-field";
import { QuestionDeck } from "../../components/kinetik/question-deck";
import { StatusButton, type ButtonStatus } from "../../components/kinetik/status-button";
import { NoticeBar } from "../../components/kinetik/notice-bar";
import {
  Card, PhoneField, isValidEthiopianMobile, toMsisdn, useToast,
} from "../../components/mesob";
import { LANGUAGES, useLanguageStore, useT, type Lang } from "../../i18n";

export function OnboardForm() {
  const t = useT();
  const toast = useToast();
  const { colors } = useKinetikTheme();
  const agentLang = useLanguageStore((s) => s.lang);
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [national, setNational] = useState("");
  const [submittedFullMsisdn, setSubmittedFullMsisdn] = useState("");
  const [preferredLang, setPreferredLang] = useState<Lang>(agentLang);
  const [otp, setOtp] = useState("");
  const [cooldown, setCooldown] = useState(60);
  const [status, setStatus] = useState<ButtonStatus>("idle");
  const [resendStatus, setResendStatus] = useState<ButtonStatus>("idle");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    if (step === 3 && cooldown > 0) {
      timer = setInterval(() => setCooldown((prev) => Math.max(0, prev - 1)), 1000);
    }
    return () => clearInterval(timer);
  }, [step, cooldown]);

  const fail = (msg: string) => {
    setErrorMsg(msg);
    toast.show({ title: t("agent.onboardTitle"), description: msg, tone: "danger" });
  };

  const sendOtp = async (fullMsisdn: string, lang: Lang) => {
    await apiFetch("/agent/onboard", {
      method: "POST",
      body: JSON.stringify({ msisdn: fullMsisdn, preferred_lang: lang }),
    });
  };

  // Step 1 -> 2: validate phone, then ask preferred language before sending.
  const handlePhoneNext = () => {
    setErrorMsg(null);
    if (!isValidEthiopianMobile(national)) {
      fail(t("agent.cashPhoneRequired"));
      return;
    }
    setStep(2);
  };

  // Step 2 -> 3: language chosen, request OTP.
  const handleLanguageComplete = async (answers: Record<string, string>) => {
    const picked = LANGUAGES.find((l) => l.nativeLabel === answers.language);
    const lang = (picked?.code ?? agentLang) as Lang;
    setPreferredLang(lang);
    setErrorMsg(null);
    const fullMsisdn = toMsisdn(national);
    setStatus("loading");
    try {
      await sendOtp(fullMsisdn, lang);
      setSubmittedFullMsisdn(fullMsisdn);
      setOtp("");
      setCooldown(60);
      setStatus("idle");
      setStep(3);
    } catch (e: unknown) {
      setStatus("idle");
      const raw = e instanceof Error ? e.message : "";
      const statusCode = (e as { status?: number })?.status;
      if (raw.includes("422") || raw.includes("409") || raw.includes("MSISDN_TAKEN") || statusCode === 422 || statusCode === 409) {
        fail(t("agent.onboardAlready"));
      } else {
        fail(raw || t("agent.onboardSendFailed"));
      }
      setStep(1);
    }
  };

  const handleResendOtp = async () => {
    if (cooldown > 0 || resendStatus === "loading") return;
    setErrorMsg(null);
    setResendStatus("loading");
    try {
      await sendOtp(submittedFullMsisdn, preferredLang);
      setCooldown(60);
      setResendStatus("idle");
      toast.show({
        title: t("agent.onboardResend"),
        description: t("agent.onboardCodeResent", { phone: submittedFullMsisdn }),
        tone: "success",
      });
    } catch (e: unknown) {
      setResendStatus("idle");
      fail(e instanceof Error && e.message ? e.message : t("agent.onboardResendFailed"));
    }
  };

  // Step 3 -> 4: verify OTP. Errors surface; never advance on failure.
  const handleVerifyOtp = async () => {
    setErrorMsg(null);
    if (!otp || otp.trim().length < 4) {
      fail(t("agent.onboardCodeRequired"));
      return;
    }
    setStatus("loading");
    try {
      await apiFetch("/identity/verify-otp", {
        method: "POST",
        body: JSON.stringify({
          registration_id: submittedFullMsisdn,
          otp: otp.trim(),
        }),
      });
      setStatus("idle");
      setStep(4);
      toast.show({
        title: t("agent.onboardDone"),
        description: t("agent.onboardDoneSub", { phone: submittedFullMsisdn }),
        tone: "success",
      });
    } catch (e: unknown) {
      setStatus("error");
      setTimeout(() => setStatus("idle"), 1600);
      fail(e instanceof Error && e.message ? e.message : t("agent.onboardVerifyFailed"));
    }
  };

  const handleReset = () => {
    setStep(1);
    setNational("");
    setSubmittedFullMsisdn("");
    setOtp("");
    setErrorMsg(null);
  };

  const steps = [
    t("agent.onboardStepPhone"),
    t("agent.onboardStepLang"),
    t("agent.onboardStepOtp"),
    t("agent.onboardStepDone"),
  ];

  return (
    <View style={styles.wrap}>
      <View style={[styles.stepRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        {steps.map((label, i) => {
          const active = step === i + 1;
          const done = step > i + 1;
          return (
            <View key={label} style={[styles.stepBadge, (active || done) && { backgroundColor: colors.emberSoft }]}>
              <Text style={[styles.stepText, { color: active || done ? colors.ember : colors.textMuted }]}>
                {label}
              </Text>
            </View>
          );
        })}
      </View>

      {errorMsg ? <NoticeBar messages={[{ text: errorMsg }]} tone="neutral" /> : null}

      {step === 1 ? (
        <Card>
          <Text style={[styles.cardTitle, { color: colors.text }]}>{t("agent.onboardPhoneTitle")}</Text>
          <Text style={[styles.cardSub, { color: colors.textMuted }]}>{t("agent.onboardPhoneSub")}</Text>
          <View style={styles.field}>
            <PhoneField
              label={t("agent.cashCustomerPhone")}
              value={national}
              onChangeText={(v) => { setNational(v); if (errorMsg) setErrorMsg(null); }}
            />
          </View>
          <StatusButton status="idle" onPress={handlePhoneNext}>
            {t("agent.next")}
          </StatusButton>
          <Text style={[styles.hint, { color: colors.textSubtle }]}>{t("agent.onboardOtpHint")}</Text>
        </Card>
      ) : null}

      {step === 2 ? (
        <View>
          <QuestionDeck
          questionLabel={t("common.question")}
            questions={[{
              id: "language",
              title: t("agent.onboardLangQuestion"),
              hint: t("agent.onboardLangHint"),
              options: LANGUAGES.map((l) => l.nativeLabel),
            }]}
            onComplete={handleLanguageComplete}
            onClose={() => setStep(1)}
            accent={colors.ember}
            nextLabel={t("agent.next")}
            finishLabel={status === "loading" ? t("common.loading") : t("agent.onboardSendOtp")}
            backLabel={t("agent.back")}
          />
        </View>
      ) : null}

      {step === 3 ? (
        <Card>
          <Text style={[styles.cardTitle, { color: colors.text }]}>{t("agent.onboardEnterOtp")}</Text>
          <Text style={[styles.cardSub, { color: colors.textMuted }]}>{t("agent.onboardEnterOtpSub")}</Text>

          <View style={[styles.phoneBox, { backgroundColor: colors.surfaceSunken }]}>
            <Text style={[styles.phoneText, { color: colors.text }]}>{submittedFullMsisdn}</Text>
            <Pressable onPress={() => setStep(1)} accessibilityRole="button" style={styles.editBtn}>
              <HugeiconsIcon icon={Edit02Icon} size={14} color={colors.ember} strokeWidth={1.8} />
              <Text style={[styles.editText, { color: colors.ember }]}>{t("agent.edit")}</Text>
            </Pressable>
          </View>

          <Text style={[styles.label, { color: colors.textMuted }]}>{t("agent.onboardOtpLabel")}</Text>
          <CodeField
            value={otp}
            onChangeText={(v) => { setOtp(v); if (errorMsg) setErrorMsg(null); }}
            length={6}
            autoFocus
            status={errorMsg ? "error" : "idle"}
            accessibilityLabel={t("agent.onboardOtpLabel")}
          />

          <StatusButton
            status={status}
            onPress={handleVerifyOtp}
            successLabel={t("common.done")}
            errorLabel={t("common.retry")}
            style={styles.cta}
          >
            {t("agent.onboardVerify")}
          </StatusButton>

          <Pressable
            onPress={handleResendOtp}
            disabled={cooldown > 0 || resendStatus === "loading"}
            accessibilityRole="button"
            style={styles.resendBtn}
          >
            <Text style={[styles.resendText, { color: cooldown > 0 ? colors.textSubtle : colors.ember }]}>
              {cooldown > 0 ? t("agent.onboardResendIn", { seconds: cooldown }) : t("agent.onboardResend")}
            </Text>
          </Pressable>
        </Card>
      ) : null}

      {step === 4 ? (
        <Card>
            <View style={styles.successHead}>
              <HugeiconsIcon icon={CheckmarkCircle02Icon} size={48} color={colors.success} strokeWidth={1.6} />
              <Text style={[styles.cardTitle, { color: colors.text }]}>{t("agent.onboardDone")}</Text>
              <Text style={[styles.cardSub, { color: colors.textMuted, textAlign: "center" }]}>
                {t("agent.onboardDoneSub", { phone: submittedFullMsisdn })}
              </Text>
            </View>
            <NoticeBar messages={[{ text: t("agent.onboardDoneHint") }]} style={styles.notice} />
            <StatusButton status="idle" onPress={handleReset}>
              {t("agent.onboardAnother")}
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
    borderRadius: 16, borderWidth: 1, padding: 8, gap: 4,
  },
  stepBadge: { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 6 },
  stepText: { fontSize: 11, fontWeight: "800" },
  cardTitle: { fontSize: 17, fontWeight: "800" },
  cardSub: { fontSize: 12.5, marginTop: 4, lineHeight: 18 },
  field: { marginVertical: 16 },
  hint: { fontSize: 11.5, textAlign: "center", marginTop: 14, lineHeight: 16 },
  phoneBox: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    borderRadius: 14, padding: 14, marginVertical: 16,
  },
  phoneText: { fontSize: 15, fontWeight: "800" },
  editBtn: { flexDirection: "row", alignItems: "center", gap: 4, padding: 4 },
  editText: { fontSize: 12, fontWeight: "700" },
  label: { fontSize: 13, fontWeight: "700", marginBottom: 8 },
  cta: { marginTop: 18 },
  resendBtn: { alignItems: "center", paddingVertical: 14 },
  resendText: { fontSize: 13, fontWeight: "700" },
  successHead: { alignItems: "center", gap: 6, marginBottom: 12 },
  notice: { marginBottom: 14 },
});
