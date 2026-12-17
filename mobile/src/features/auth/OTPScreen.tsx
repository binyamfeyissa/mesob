import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { apiFetch } from "../../api/client";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { useLanguageStore, useT } from "../../i18n";
import { IconButton, Screen, useToast } from "../../components/mesob";
import { CodeField, type CodeFieldStatus } from "../../components/kinetik/code-field";
import { Countdown } from "../../components/kinetik/countdown";
import { PageDots } from "../../components/kinetik/page-dots";
import { WordCascade } from "../../components/kinetik/word-cascade";
import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";

interface OTPScreenProps {
  registrationId: string;
  msisdn?: string;
  onSuccess: (challengeToken: string) => void;
  onBack?: () => void;
  isSignupFlow?: boolean;
}

const RESEND_SECONDS = 45;

export function OTPScreen({
  registrationId,
  msisdn = "+251 9XX XXX XXX",
  onSuccess,
  onBack,
  isSignupFlow = true,
}: OTPScreenProps) {
  const t = useT();
  const toast = useToast();
  const { colors } = useKinetikTheme();
  const lang = useLanguageStore((s) => s.lang);
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [codeStatus, setCodeStatus] = useState<CodeFieldStatus>("idle");
  const [currentRegistrationId, setCurrentRegistrationId] = useState(registrationId);
  const [deadline, setDeadline] = useState(() => Date.now() + RESEND_SECONDS * 1000);
  const [canResend, setCanResend] = useState(false);
  const verifying = useRef(false);

  useEffect(() => setCurrentRegistrationId(registrationId), [registrationId]);

  const handleVerify = async (code: string) => {
    if (code.length < 6 || verifying.current) return;
    verifying.current = true;
    setLoading(true);
    try {
      const res = await apiFetch<{ data: { verified: boolean; challenge_token: string } }>(
        "/identity/verify-otp",
        { method: "POST", body: JSON.stringify({ registration_id: currentRegistrationId, otp: code }) },
      );
      if (!res.data.verified) {
        setCodeStatus("error");
        toast.show({ title: t("auth.wrongOtpTitle"), description: t("auth.wrongOtpBody"), tone: "danger" });
        setOtp("");
        setTimeout(() => setCodeStatus("idle"), 1200);
        return;
      }
      setCodeStatus("success");
      onSuccess(res.data.challenge_token);
    } catch (e: any) {
      setCodeStatus("error");
      toast.show({ title: t("auth.errorTitle"), description: e.message, tone: "danger" });
      setOtp("");
      setTimeout(() => setCodeStatus("idle"), 1200);
    } finally {
      verifying.current = false;
      setLoading(false);
    }
  };

  // There is no dedicated resend endpoint; re-issuing registration for the
  // same number is the real call that sends a fresh code. If the backend
  // rejects it, the error is shown — no fake "sent" state.
  const handleResend = async () => {
    if (!canResend || resending) return;
    if (!/^\+251[79]\d{8}$/.test(msisdn)) {
      toast.show({
        title: t("auth.resendUnavailableTitle"),
        description: t("auth.resendUnavailableBody"),
        tone: "warning",
      });
      return;
    }
    setResending(true);
    try {
      const res = await apiFetch<{ data: { registration_id: string } }>("/identity/register", {
        method: "POST",
        body: JSON.stringify({ msisdn, lang }),
      });
      if (res.data?.registration_id) setCurrentRegistrationId(res.data.registration_id);
      setOtp("");
      setCodeStatus("idle");
      setCanResend(false);
      setDeadline(Date.now() + RESEND_SECONDS * 1000);
      toast.show({
        title: t("auth.codeResentTitle"),
        description: t("auth.codeResentBody", { msisdn }),
        tone: "success",
      });
    } catch (e: any) {
      toast.show({ title: t("auth.errorTitle"), description: e.message, tone: "danger" });
    } finally {
      setResending(false);
    }
  };

  return (
    <Screen scroll={false}>
      <View style={styles.top}>
        {onBack ? (
          <IconButton icon={ArrowLeft01Icon} onPress={onBack} label={t("auth.back")} />
        ) : (
          <View style={styles.spacer} />
        )}
        {isSignupFlow ? (
          <PageDots
            count={3}
            index={1}
            variant="expand"
            accessibilityLabel={t("auth.stepLabel", { current: 2, total: 3 })}
          />
        ) : null}
        <View style={styles.spacer} />
      </View>

      <WordCascade
        text={t(isSignupFlow ? "auth.verifyTitle" : "auth.enterOtpTitle")}
        style={[styles.title, { color: colors.text }]}
      />
      <Text style={[styles.subtitle, { color: colors.textMuted }]}>
        {t("auth.otpSentTo", { msisdn })}
      </Text>

      <CodeField
        value={otp}
        onChangeText={setOtp}
        onComplete={handleVerify}
        length={6}
        status={codeStatus}
        accessibilityLabel={t("auth.codeLabel")}
        autoFocus
        disabled={loading}
        style={styles.code}
      />
      {loading ? (
        <Text style={[styles.hint, { color: colors.textMuted }]}>{t("common.loading")}</Text>
      ) : null}

      <View style={styles.resend}>
        {canResend ? (
          <Pressable
            onPress={handleResend}
            disabled={resending}
            accessibilityRole="button"
            accessibilityState={{ disabled: resending }}
            hitSlop={8}
            style={styles.resendBtn}
          >
            <Text style={[styles.resendText, { color: colors.azure }]}>
              {resending ? t("common.loading") : t("auth.resendCode")}
            </Text>
          </Pressable>
        ) : (
          <>
            <Countdown
              to={deadline}
              onComplete={() => setCanResend(true)}
              labels={{
                days: t("countdown.days"),
                hours: t("countdown.hours"),
                minutes: t("countdown.minutes"),
                seconds: t("countdown.seconds"),
              }}
              liveLabel={t("auth.resendCode")}
              accessibilityLabel={t("auth.resendIn")}
              style={styles.countdown}
            />
            <Text style={[styles.hint, { color: colors.textMuted }]}>{t("auth.resendIn")}</Text>
          </>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    marginBottom: 24,
  },
  spacer: { width: 44 },
  title: { fontSize: 32, lineHeight: 38, fontWeight: "800", letterSpacing: -0.8 },
  subtitle: { fontSize: 15, lineHeight: 22, marginTop: 8, marginBottom: 32 },
  code: { alignSelf: "center" },
  hint: { fontSize: 13, textAlign: "center", marginTop: 14 },
  resend: { marginTop: 36, alignItems: "center" },
  resendBtn: { paddingVertical: 10, paddingHorizontal: 16 },
  resendText: { fontSize: 15, fontWeight: "800" },
  countdown: { transform: [{ scale: 0.72 }] },
});
