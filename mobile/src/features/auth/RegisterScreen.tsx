import { useState } from "react";
import { Image, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { apiFetch } from "../../api/client";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { useLanguageStore, useT } from "../../i18n";
import {
  IconButton, LanguagePicker, PhoneField, Screen, ServerUrlLink, ThemeRow,
  isValidEthiopianMobile, toMsisdn, useToast,
} from "../../components/mesob";
import { StatusButton, type ButtonStatus } from "../../components/kinetik/status-button";
import { WordCascade } from "../../components/kinetik/word-cascade";
import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";

interface RegisterScreenProps {
  onSuccess: (registrationId: string, msisdn: string, regionId: string, lang: string) => void;
  onBack?: () => void;
  onLogin?: () => void;
}

const DEFAULT_REGION = "00000000-0000-7000-8000-000000000001"; // Default to Addis Ababa

export function RegisterScreen({ onSuccess, onBack, onLogin }: RegisterScreenProps) {
  const t = useT();
  const toast = useToast();
  const { colors } = useKinetikTheme();
  const lang = useLanguageStore((s) => s.lang);
  const [msisdn, setMsisdn] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<ButtonStatus>("idle");

  const fail = () => {
    setStatus("error");
    setTimeout(() => setStatus("idle"), 1600);
  };

  const handleRegister = async () => {
    if (!isValidEthiopianMobile(msisdn)) {
      setError(t("auth.phoneInvalid"));
      toast.show({ title: t("auth.invalidNumberTitle"), description: t("auth.phoneInvalid"), tone: "warning" });
      fail();
      return;
    }
    const formattedMsisdn = toMsisdn(msisdn);
    setError(null);
    setLoading(true);
    setStatus("loading");
    try {
      const res = await apiFetch<{ data: { registration_id: string; otp_channel: string; expires_in: number } }>(
        "/identity/register",
        { method: "POST", body: JSON.stringify({ msisdn: formattedMsisdn, lang }) },
      );
      setStatus("success");
      onSuccess(res.data.registration_id, formattedMsisdn, DEFAULT_REGION, lang);
    } catch (e: any) {
      fail();
      if (e.message?.includes("active account already exists") || e.message?.includes("MSISDN_TAKEN")) {
        toast.show({
          title: t("auth.accountExistsTitle"),
          description: t("auth.accountExistsBody"),
          tone: "warning",
          action: onLogin ? { label: t("auth.logIn"), onPress: onLogin } : undefined,
        });
      } else {
        toast.show({ title: t("auth.errorTitle"), description: e.message, tone: "danger" });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
        {onBack ? (
          <View style={styles.top}>
            <IconButton icon={ArrowLeft01Icon} onPress={onBack} label={t("auth.back")} />
          </View>
        ) : null}
        <Image
          source={require("../../assets/images/mesob logo ver.png")}
          style={styles.logo}
          accessibilityIgnoresInvertColors
        />
        <WordCascade text={t("auth.createAccount")} style={[styles.title, { color: colors.text }]} />
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>{t("auth.createAccountSub")}</Text>

        <PhoneField
          value={msisdn}
          onChangeText={(v) => {
            setError(null);
            setMsisdn(v);
          }}
          label={t("auth.phoneLabel")}
          error={error ?? undefined}
          autoFocus
        />

        <View style={styles.submit}>
          <StatusButton
            status={status}
            onPress={handleRegister}
            disabled={loading}
            successLabel={t("auth.codeSent")}
            errorLabel={t("common.retry")}
          >
            {t("auth.continue")}
          </StatusButton>
        </View>

        <View style={styles.linkRow}>
          <Text style={[styles.linkText, { color: colors.textMuted }]}>{t("auth.alreadyHaveAccount")}</Text>
          <Pressable onPress={onLogin} accessibilityRole="button" hitSlop={8}>
            <Text style={[styles.linkAction, { color: colors.azure }]}>{t("auth.logIn")}</Text>
          </Pressable>
        </View>

        <View style={styles.language}>
          <LanguagePicker />
          <ThemeRow />
          <ServerUrlLink />
        </View>

        <Text style={[styles.terms, { color: colors.textSubtle }]}>{t("auth.termsLine")}</Text>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: "row", marginBottom: 12 },
  logo: { width: 72, height: 72, resizeMode: "contain", marginBottom: 20 },
  title: { fontSize: 32, lineHeight: 38, fontWeight: "800", letterSpacing: -0.8 },
  subtitle: { fontSize: 15, lineHeight: 22, marginTop: 8, marginBottom: 28 },
  submit: { marginTop: 22, alignItems: "stretch" },
  linkRow: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 6, marginTop: 24, flexWrap: "wrap",
  },
  linkText: { fontSize: 14 },
  linkAction: { fontSize: 14, fontWeight: "800" },
  language: { marginTop: 28, gap: 12 },
  terms: { fontSize: 12.5, lineHeight: 18, textAlign: "center", marginTop: 24 },
});
