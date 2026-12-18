import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { LockIcon, Tick02Icon } from "@hugeicons/core-free-icons";
import { apiFetch } from "../../api/client";
import { useAuthStore } from "../../lib/authStore";
import { storePin } from "../../utils/pin";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { useT } from "../../i18n";
import {
  Card, PageHeader, PinDots, PinPad, PrimaryActionButton, Screen, isWeakPin, useToast,
} from "../../components/mesob";
import { PageDots } from "../../components/kinetik/page-dots";
import { type ButtonStatus } from "../../components/kinetik/status-button";
import { WordCascade } from "../../components/kinetik/word-cascade";
import { passwordStrength, type PasswordRule } from "../../components/kinetik/password-meter";

interface SetPINScreenProps {
  challengeToken: string;
  msisdn: string;
  regionId: string;
  lang: string;
  onSuccess: () => void;
  onBack?: () => void;
}

const PIN_LENGTH = 6;

export function SetPINScreen({ challengeToken, msisdn, regionId, lang, onSuccess, onBack }: SetPINScreenProps) {
  const t = useT();
  const toast = useToast();
  const { colors } = useKinetikTheme();
  const { setSession } = useAuthStore();
  const [step, setStep] = useState<"create" | "confirm">("create");
  const [pin, setPin] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<ButtonStatus>("idle");
  const [error, setError] = useState<string | undefined>();
  const [shakeKey, setShakeKey] = useState(0);
  const fail = (message: string) => { setError(message); setShakeKey((k) => k + 1); };

  const currentPin = step === "create" ? pin : confirm;

  // PasswordMeter adapted for a numeric PIN: same rule/strength model,
  // PIN rules instead of password rules, no text field (PinPad is the input).
  const rules: PasswordRule[] = [
    { label: t("auth.ruleLength", { count: PIN_LENGTH }), test: (p) => p.length >= PIN_LENGTH },
    { label: t("auth.ruleNotRepeated"), test: (p) => p.length > 0 && !/^(\d)\1+$/.test(p) },
    {
      label: t("auth.ruleNotSequence"),
      test: (p) => p.length > 0 && !"0123456789".includes(p) && !"9876543210".includes(p),
    },
  ];
  const strength = passwordStrength(pin, rules);

  const rejectWeak = (candidate: string): boolean => {
    if (!isWeakPin(candidate)) return false;
    fail(t("auth.weakPinTitle"));
    const repeated = /^(\d)\1+$/.test(candidate);
    toast.show({
      title: t("auth.weakPinTitle"),
      description: t(repeated ? "auth.weakPinRepeated" : "auth.weakPinSequence"),
      tone: "warning",
    });
    return true;
  };

  const handlePressNumber = (num: string) => {
    if (loading || currentPin.length >= PIN_LENGTH) return;
    setError(undefined);
    if (step === "create") {
      const newPin = pin + num;
      if (newPin.length === PIN_LENGTH && rejectWeak(newPin)) {
        setPin("");
        return;
      }
      setPin(newPin);
      if (newPin.length === PIN_LENGTH) {
        setTimeout(() => setStep("confirm"), 300);
      }
    } else {
      const newConfirm = confirm + num;
      setConfirm(newConfirm);
      if (newConfirm.length === PIN_LENGTH) {
        setTimeout(() => {
          if (pin !== newConfirm) {
            fail(t("auth.pinMismatchTitle"));
            toast.show({
              title: t("auth.pinMismatchTitle"),
              description: t("auth.pinMismatchBody"),
              tone: "danger",
            });
            setConfirm("");
          } else {
            handleSetPIN(newConfirm);
          }
        }, 300);
      }
    }
  };

  const handlePressBackspace = () => {
    if (loading || currentPin.length === 0) return;
    if (step === "create") setPin(pin.slice(0, -1));
    else setConfirm(confirm.slice(0, -1));
  };

  const handleNext = () => {
    if (step === "create") {
      if (pin.length < 4) {
        fail(t("auth.pinTooShort"));
        toast.show({ title: t("auth.weakPinTitle"), description: t("auth.pinTooShort"), tone: "warning" });
        return;
      }
      if (rejectWeak(pin)) {
        setPin("");
        return;
      }
      setStep("confirm");
    } else {
      handleSetPIN();
    }
  };

  const handleBack = () => {
    if (step === "confirm") {
      setConfirm("");
      setStep("create");
    } else if (onBack) {
      onBack();
    }
  };

  const handleSetPIN = async (finalConfirmStr?: string) => {
    const confirmVal = finalConfirmStr || confirm;
    if (confirmVal.length < 4) return;
    if (pin !== confirmVal) {
      fail(t("auth.pinMismatchTitle"));
      toast.show({
        title: t("auth.pinMismatchTitle"),
        description: t("auth.pinMismatchBody"),
        tone: "danger",
      });
      setConfirm("");
      return;
    }
    setLoading(true);
    setStatus("loading");
    try {
      const res = await apiFetch<{
        data: { access_token: string; refresh_token: string; user_id: string; role: string; kyc_tier: number; wallet_account_id?: string };
      }>("/identity/set-pin", {
        method: "POST",
        body: JSON.stringify({ challenge_token: challengeToken, msisdn, pin, region_id: regionId, lang }),
      });
      await storePin(pin);
      setSession({
        accessToken: res.data.access_token,
        refreshToken: res.data.refresh_token,
        role: res.data.role,
        userId: res.data.user_id,
        kycTier: res.data.kyc_tier,
        msisdn,
        walletAccountId: res.data.wallet_account_id ?? "",
      });
      setStatus("success");
      onSuccess();
    } catch (e: unknown) {
      setStatus("error");
      setTimeout(() => setStatus("idle"), 1600);
      toast.show({
        title: t("auth.errorTitle"),
        description: e instanceof Error ? e.message : t("auth.pinSetFailed"),
        tone: "danger",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen scroll={false}>
      <PageHeader
        onBack={handleBack}
        backLabel={t("auth.back")}
        style={styles.top}
        right={(
          <PageDots
            count={3}
            index={2}
            variant="expand"
            accessibilityLabel={t("auth.stepLabel", { current: 3, total: 3 })}
          />
        )}
      />

      <View style={styles.pinHead}>
        <WordCascade
          key={step}
          text={t(step === "create" ? "auth.createPin" : "auth.confirmPin")}
          style={[styles.title, { color: colors.text }]}
        />
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>
          {t(step === "create" ? "auth.createPinSub" : "auth.confirmPinSub")}
        </Text>
      </View>

      <PinDots length={PIN_LENGTH} filled={currentPin.length} error={!!error} shakeKey={shakeKey} />
      <Text
        style={[styles.pinError, { color: colors.danger }]}
        accessibilityLiveRegion="polite"
      >
        {error ?? " "}
      </Text>

      {step === "create" ? (
        <View style={styles.rules} accessibilityLabel={t("auth.pinStrength")}>
          <View style={styles.segments}>
            {[0, 1, 2, 3].map((i) => (
              <View
                key={i}
                style={[
                  styles.segment,
                  { backgroundColor: i < strength ? colors.azure : colors.surfaceSunken },
                ]}
              />
            ))}
          </View>
          {rules.map((rule) => {
            const met = rule.test(pin);
            return (
              <View key={rule.label} style={styles.ruleRow}>
                <HugeiconsIcon
                  icon={Tick02Icon}
                  size={15}
                  color={met ? colors.success : colors.textSubtle}
                  strokeWidth={2.2}
                />
                <Text style={[styles.ruleText, { color: met ? colors.text : colors.textMuted }]}>
                  {rule.label}
                </Text>
              </View>
            );
          })}
        </View>
      ) : (
        <Card style={styles.banner}>
          <View style={[styles.bannerIcon, { backgroundColor: colors.azureSoft }]}>
            <HugeiconsIcon icon={LockIcon} size={20} color={colors.azure} strokeWidth={1.8} />
          </View>
          <View style={styles.bannerText}>
            <Text style={[styles.bannerTitle, { color: colors.text }]}>{t("auth.keepPinSafe")}</Text>
            <Text style={[styles.bannerDesc, { color: colors.textMuted }]}>{t("auth.keepPinSafeBody")}</Text>
          </View>
        </Card>
      )}

      <PinPad
        onDigit={handlePressNumber}
        onDelete={handlePressBackspace}
        deleteLabel={t("auth.deleteDigit")}
        disabled={loading}
      />

      <View style={{ flex: 1 }} />
      <PrimaryActionButton
        label={status === "success"
          ? t("common.done")
          : t(step === "create" ? "auth.continue" : "auth.finish")}
        onPress={handleNext}
        disabled={currentPin.length < 4 || status === "success"}
        loading={loading}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { marginBottom: 24 },
  title: { fontSize: 30, lineHeight: 36, fontWeight: "800", letterSpacing: -0.8 },
  subtitle: { fontSize: 14.5, lineHeight: 21, marginTop: 8, textAlign: "center" },
  pinHead: { alignItems: "center", marginBottom: 22 },
  pinError: {
    fontSize: 13, fontWeight: "600", textAlign: "center",
    minHeight: 18, marginTop: 12, marginBottom: 14,
  },
  rules: { gap: 7, marginBottom: 16 },
  segments: { flexDirection: "row", gap: 6, marginBottom: 6 },
  segment: { flex: 1, height: 5, borderRadius: 3 },
  ruleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  ruleText: { fontSize: 13, fontWeight: "600" },
  banner: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 16 },
  bannerIcon: {
    width: 42, height: 42, borderRadius: 14,
    alignItems: "center", justifyContent: "center",
  },
  bannerText: { flex: 1 },
  bannerTitle: { fontSize: 15, fontWeight: "700" },
  bannerDesc: { fontSize: 13, lineHeight: 18, marginTop: 2 },
});
