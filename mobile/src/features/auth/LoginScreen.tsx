import { useEffect, useState } from "react";
import { Image, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { apiFetch } from "../../api/client";
import { useAuthStore } from "../../lib/authStore";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getStoredRawPin, storePin } from "../../utils/pin";
import * as LocalAuthentication from "expo-local-authentication";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { useT } from "../../i18n";
import {
  IconButton, LanguagePicker, PhoneField, PinDots, PinPad, Screen, ServerUrlLink, ThemeRow,
  isValidEthiopianMobile, toMsisdn, useToast,
} from "../../components/mesob";
import { StatusButton, type ButtonStatus } from "../../components/kinetik/status-button";
import { WordCascade } from "../../components/kinetik/word-cascade";
import { Skeleton, SkeletonGroup } from "../../components/kinetik/skeleton-sweep";
import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";

const PIN_LENGTH = 6;

interface LoginScreenProps {
  onSuccess: () => void;
  onRegister: () => void;
  expectedRole?: string;
}

export function LoginScreen({ onSuccess, onRegister, expectedRole }: LoginScreenProps) {
  const t = useT();
  const toast = useToast();
  const { colors } = useKinetikTheme();
  const { setSession } = useAuthStore();

  const [storedMsisdn, setStoredMsisdn] = useState("");
  const [inputMsisdn, setInputMsisdn] = useState("");
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [phoneStatus, setPhoneStatus] = useState<ButtonStatus>("idle");
  const [loginStep, setLoginStep] = useState<"phone" | "pin">("phone");

  useEffect(() => {
    AsyncStorage.getItem("msisdn")
      .then((value) => {
        if (value) {
          setStoredMsisdn(value);
          setLoginStep("pin");
        } else {
          setLoginStep("phone");
        }
      })
      .finally(() => setChecking(false));
  }, []);

  const doLogin = async (m: string, p: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{
        data: {
          access_token: string;
          refresh_token: string;
          role: string;
          kyc_tier: number;
          user_id: string;
          wallet_account_id?: string;
        };
      }>("/identity/login", {
        method: "POST",
        body: JSON.stringify({ msisdn: m, pin: p, expected_role: "USER" }),
      });

      if (expectedRole && res.data.role !== expectedRole) {
        const description = t(
          expectedRole === "USER" ? "auth.roleMismatchAgent" : "auth.roleMismatchUser",
        );
        toast.show({ title: t("auth.roleMismatchTitle"), description, tone: "danger" });
        throw new Error(description);
      }

      setSession({
        accessToken: res.data.access_token,
        refreshToken: res.data.refresh_token,
        role: res.data.role,
        userId: res.data.user_id,
        kycTier: res.data.kyc_tier,
        msisdn: m,
        walletAccountId: res.data.wallet_account_id ?? "",
      });

      await storePin(p);
      onSuccess();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : t("auth.signInFailed"));
      setPin("");
    } finally {
      setLoading(false);
    }
  };

  const handleBiometricAuth = async () => {
    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      if (!hasHardware) {
        toast.show({
          title: t("auth.biometricUnavailableTitle"),
          description: t("auth.biometricUnavailableBody"),
          tone: "warning",
        });
        return;
      }
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();
      if (!isEnrolled) {
        toast.show({
          title: t("auth.biometricNotSetUpTitle"),
          description: t("auth.biometricNotSetUpBody"),
          tone: "warning",
        });
        return;
      }
      const auth = await LocalAuthentication.authenticateAsync({
        promptMessage: t("auth.biometricPrompt"),
        fallbackLabel: t("auth.biometricFallback"),
      });
      if (auth.success) {
        const rawPin = await getStoredRawPin();
        if (rawPin && storedMsisdn) {
          await doLogin(storedMsisdn, rawPin);
        } else {
          toast.show({
            title: t("auth.pinRequiredTitle"),
            description: t("auth.pinRequiredBody"),
            tone: "warning",
          });
        }
      }
    } catch (e: any) {
      toast.show({
        title: t("auth.authFailedTitle"),
        description: e?.message || t("common.retry"),
        tone: "danger",
      });
    }
  };

  const handlePhoneContinue = () => {
    if (!isValidEthiopianMobile(inputMsisdn)) {
      setError(t("auth.phoneInvalid"));
      setPhoneStatus("error");
      setTimeout(() => setPhoneStatus("idle"), 1600);
      return;
    }
    setError(null);
    setStoredMsisdn(toMsisdn(inputMsisdn));
    setLoginStep("pin");
  };

  const handlePressNumber = (number: string) => {
    if (loading || pin.length >= PIN_LENGTH) return;
    const nextPin = pin + number;
    setPin(nextPin);
    if (nextPin.length === PIN_LENGTH) {
      if (storedMsisdn) doLogin(storedMsisdn, nextPin);
      else setError(t("auth.enterPhoneFirst"));
    }
  };

  const handlePressBackspace = () => {
    if (loading || pin.length === 0) return;
    setPin(pin.slice(0, -1));
    setError(null);
  };

  const handleUseAnotherNumber = async () => {
    try {
      await AsyncStorage.clear();
    } catch {
      // Preserve existing behavior.
    }
    setStoredMsisdn("");
    setInputMsisdn("");
    setPin("");
    setError(null);
    setLoginStep("phone");
  };

  if (checking) {
    return (
      <Screen scroll={false}>
        <SkeletonGroup accessibilityLabel={t("auth.checkingAccount")}>
          <View style={styles.skeleton}>
            <Skeleton circle={72} />
            <Skeleton width="70%" height={30} radius={10} />
            <Skeleton width="90%" height={16} radius={8} />
            <Skeleton height={56} radius={16} />
            <Skeleton height={52} radius={16} />
          </View>
        </SkeletonGroup>
      </Screen>
    );
  }

  if (loginStep === "phone") {
    return (
      <Screen>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <Image
            source={require("../../assets/images/mesob logo ver.png")}
            style={styles.logo}
            accessibilityIgnoresInvertColors
          />
          <WordCascade
            text={t("auth.welcomeBack")}
            style={[styles.title, { color: colors.text }]}
          />
          <Text style={[styles.subtitle, { color: colors.textMuted }]}>
            {t("auth.loginSubtitle")}
          </Text>

          <PhoneField
            value={inputMsisdn}
            onChangeText={(v) => {
              setError(null);
              setInputMsisdn(v);
            }}
            label={t("auth.phoneLabel")}
            error={error ?? undefined}
            autoFocus
          />

          <View style={styles.submit}>
            <StatusButton
              status={phoneStatus}
              onPress={handlePhoneContinue}
              successLabel={t("common.done")}
              errorLabel={t("common.retry")}
            >
              {t("auth.continue")}
            </StatusButton>
          </View>

          <View style={styles.linkRow}>
            <Text style={[styles.linkText, { color: colors.textMuted }]}>{t("auth.noAccount")}</Text>
            <Pressable onPress={onRegister} accessibilityRole="button" hitSlop={8}>
              <Text style={[styles.linkAction, { color: colors.azure }]}>{t("auth.register")}</Text>
            </Pressable>
          </View>

          <View style={styles.language}>
            <LanguagePicker />
            <ThemeRow />
            <ServerUrlLink />
          </View>
        </KeyboardAvoidingView>
      </Screen>
    );
  }

  return (
    <Screen scroll={false}>
      <View style={styles.pinTop}>
        <IconButton icon={ArrowLeft01Icon} onPress={handleUseAnotherNumber} label={t("auth.back")} />
      </View>
      <WordCascade text={t("auth.enterPin")} style={[styles.title, { color: colors.text }]} />
      <Text style={[styles.subtitle, { color: colors.textMuted }]}>
        {t("auth.enterPinSub", { count: PIN_LENGTH, msisdn: storedMsisdn })}
      </Text>

      <PinDots length={PIN_LENGTH} filled={pin.length} error={!!error} />
      {error ? (
        <Text style={[styles.error, { color: colors.danger }]} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : loading ? (
        <Text style={[styles.error, { color: colors.textMuted }]}>{t("common.loading")}</Text>
      ) : (
        <Text style={styles.error}> </Text>
      )}

      <View style={styles.pad}>
        <PinPad
          onDigit={handlePressNumber}
          onDelete={handlePressBackspace}
          onBiometric={handleBiometricAuth}
          biometricLabel={t("auth.biometricLabel")}
          deleteLabel={t("auth.deleteDigit")}
          disabled={loading}
        />
      </View>

      <View style={styles.serverRow}>
        <ServerUrlLink />
      </View>
      <View style={styles.linkRow}>
        <Text style={[styles.linkText, { color: colors.textMuted }]}>{t("auth.notYourAccount")}</Text>
        <Pressable onPress={handleUseAnotherNumber} accessibilityRole="button" hitSlop={8}>
          <Text style={[styles.linkAction, { color: colors.azure }]}>{t("auth.useAnotherNumber")}</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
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
  serverRow: { alignItems: "center", marginTop: 20 },
  pinTop: { flexDirection: "row", marginBottom: 18 },
  error: { fontSize: 13, fontWeight: "600", textAlign: "center", minHeight: 18 },
  pad: { marginTop: 18 },
  skeleton: { gap: 16, paddingTop: 24 },
});
