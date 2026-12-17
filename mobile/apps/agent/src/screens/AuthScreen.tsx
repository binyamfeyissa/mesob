/**
 * Agent login — Kinetik Phase 3. PhoneField -> PinPad (auto-submit at 6
 * digits) + StatusButton. Login API, role check, session and agent-region
 * caching preserved exactly. No biometric flow existed for agents, so none
 * is invented here.
 */
import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  BackHandler, Image, KeyboardAvoidingView, Platform, Pressable,
  ScrollView, StyleSheet, Text, View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { apiFetch } from "../../../../src/api/client";
import { useAuthStore } from "../../../../src/lib/authStore";
import { useKinetikTheme } from "../../../../src/lib/kinetik/tokens/theme";
import { StatusButton, type ButtonStatus } from "../../../../src/components/kinetik/status-button";
import { NoticeBar } from "../../../../src/components/kinetik/notice-bar";
import {
  LanguagePicker, PhoneField, PinDots, PinPad, ServerUrlLink,
  isValidEthiopianMobile, toMsisdn, useToast,
} from "../../../../src/components/mesob";
import { useT } from "../../../../src/i18n";

const DEMO_AGENT = { msisdn: "+251911000004", pin: "111111" };
const PIN_LENGTH = 6;

export function AuthScreen({ onAuthenticated }: { onAuthenticated: () => void }) {
  const t = useT();
  const toast = useToast();
  const { colors } = useKinetikTheme();
  const { setSession } = useAuthStore();
  const [national, setNational] = useState("");
  const [pin, setPin] = useState("");
  const [status, setStatus] = useState<ButtonStatus>("idle");
  const [step, setStep] = useState<"phone" | "pin">("phone");
  const [error, setError] = useState<string | null>(null);
  const [storedMsisdn, setStoredMsisdn] = useState("");

  useEffect(() => {
    AsyncStorage.getItem("msisdn").then((val) => {
      if (val) {
        setStoredMsisdn(val);
        setStep("pin");
      }
    });
  }, []);

  useEffect(() => {
    const onBackPress = () => {
      if (step === "pin" && !storedMsisdn) {
        setStep("phone");
        setPin("");
        return true;
      }
      return false;
    };
    const backHandler = BackHandler.addEventListener("hardwareBackPress", onBackPress);
    return () => backHandler.remove();
  }, [step, storedMsisdn]);

  const doLogin = async (m: string, p: string) => {
    setStatus("loading");
    setError(null);
    const fullMsisdn = m.startsWith("+251") ? m : toMsisdn(m);
    try {
      const res = await apiFetch<{
        data: {
          access_token: string;
          refresh_token: string;
          user_id: string;
          msisdn: string;
          role: string;
          name: string;
          kyc_tier: number;
        };
      }>("/identity/login", {
        method: "POST",
        body: JSON.stringify({ msisdn: fullMsisdn, pin: p, expected_role: "AGENT" }),
      });

      if (res.data.role !== "AGENT") {
        setStatus("error");
        setPin("");
        setError(t("auth.roleMismatchUser"));
        toast.show({
          title: t("auth.roleMismatchTitle"),
          description: t("auth.roleMismatchUser"),
          tone: "danger",
        });
        setTimeout(() => setStatus("idle"), 1600);
        return;
      }

      setSession({
        accessToken: res.data.access_token,
        refreshToken: res.data.refresh_token,
        role: res.data.role,
        userId: res.data.user_id,
        kycTier: res.data.kyc_tier,
        msisdn: m,
      });

      // Fetch agent profile to cache region_id for OnboardForm
      try {
        const profile = await apiFetch<{ data: { region_id?: string } }>("/agent/float");
        if (profile.data.region_id) {
          await AsyncStorage.setItem("agent_region_id", profile.data.region_id);
        }
      } catch {
        // Non-fatal — OnboardForm falls back to default region
      }

      setStatus("success");
      onAuthenticated();
    } catch (e: unknown) {
      setStatus("error");
      setPin("");
      setError(e instanceof Error ? e.message : t("common.retry"));
      setTimeout(() => setStatus("idle"), 1600);
    }
  };

  const targetMsisdn = storedMsisdn || national;

  const onDigit = (d: string) => {
    if (status === "loading" || pin.length >= PIN_LENGTH) return;
    const next = pin + d;
    setPin(next);
    setError(null);
    if (next.length === PIN_LENGTH) {
      if (!targetMsisdn) {
        setError(t("agent.loginEnterPhonePin"));
        setPin("");
        return;
      }
      doLogin(targetMsisdn, next);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.logoWrap}>
            <Image
              source={require("../../../../src/assets/images/mesob logo ver.png")}
              style={styles.logo}
            />
          </View>
          <Text style={[styles.heading, { color: colors.text }]}>{t("agent.loginTitle")}</Text>
          <Text style={[styles.subheading, { color: colors.textMuted }]}>{t("agent.loginSub")}</Text>

          {error ? <NoticeBar messages={[{ text: error }]} tone="neutral" style={styles.notice} /> : null}

          {step === "phone" ? (
            <View style={styles.section}>
              <PhoneField
                label={t("agent.loginPhone")}
                value={national}
                onChangeText={setNational}
                autoFocus
              />
              <StatusButton
                status="idle"
                disabled={!isValidEthiopianMobile(national)}
                onPress={() => {
                  if (!isValidEthiopianMobile(national)) {
                    setError(t("agent.loginPhoneInvalid"));
                    return;
                  }
                  setError(null);
                  setStep("pin");
                }}
                style={styles.cta}
              >
                {t("agent.next")}
              </StatusButton>
            </View>
          ) : (
            <View style={styles.section}>
              {storedMsisdn ? (
                <View style={styles.welcome}>
                  <Text style={[styles.welcomeLabel, { color: colors.textMuted }]}>
                    {t("agent.loginWelcomeBack").toUpperCase()}
                  </Text>
                  <Text style={[styles.welcomePhone, { color: colors.text }]}>{storedMsisdn}</Text>
                </View>
              ) : (
                <Pressable
                  onPress={() => { setStep("phone"); setPin(""); }}
                  accessibilityRole="button"
                  style={styles.welcome}
                >
                  <Text style={[styles.welcomePhone, { color: colors.text }]}>{toMsisdn(national)}</Text>
                  <Text style={[styles.changePhone, { color: colors.ember }]}>
                    {t("agent.loginChangePhone")}
                  </Text>
                </Pressable>
              )}

              <Text style={[styles.pinTitle, { color: colors.text }]}>{t("agent.loginPinTitle")}</Text>
              <PinDots length={PIN_LENGTH} filled={pin.length} error={status === "error"} />
              <PinPad
                onDigit={onDigit}
                onDelete={() => setPin((p) => p.slice(0, -1))}
                deleteLabel={t("agent.loginDelete")}
                disabled={status === "loading"}
              />

              <StatusButton
                status={status}
                disabled={pin.length < PIN_LENGTH}
                onPress={() => {
                  if (!targetMsisdn || pin.length < PIN_LENGTH) {
                    setError(t("agent.loginEnterPhonePin"));
                    return;
                  }
                  doLogin(targetMsisdn, pin);
                }}
                successLabel={t("common.done")}
                errorLabel={t("common.retry")}
                style={styles.cta}
              >
                {t("agent.loginSignIn")}
              </StatusButton>

              {storedMsisdn ? (
                <Pressable
                  style={styles.notYou}
                  accessibilityRole="button"
                  onPress={() => {
                    AsyncStorage.clear();
                    setStoredMsisdn("");
                    setNational("");
                    setPin("");
                    setStep("phone");
                  }}
                >
                  <Text style={[styles.notYouText, { color: colors.danger }]}>
                    {t("agent.loginNotYou")}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          )}

          <View style={[styles.demo, { borderTopColor: colors.border }]}>
            <Text style={[styles.demoLabel, { color: colors.textSubtle }]}>
              {t("agent.loginDemo").toUpperCase()}
            </Text>
            <Pressable
              onPress={() => doLogin(DEMO_AGENT.msisdn, DEMO_AGENT.pin)}
              disabled={status === "loading"}
              accessibilityRole="button"
              style={[styles.demoBtn, { backgroundColor: colors.emberSoft, borderColor: colors.border }]}
            >
              <Text style={[styles.demoBtnText, { color: colors.ember }]}>
                {t("agent.loginUseDemo", { phone: DEMO_AGENT.msisdn })}
              </Text>
            </Pressable>
          </View>

          <LanguagePicker />
          <ServerUrlLink />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  container: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 20, paddingBottom: 40, gap: 16 },
  logoWrap: { alignItems: "center", marginTop: 10 },
  logo: { width: 110, height: 110, resizeMode: "contain" },
  heading: { fontSize: 26, fontWeight: "800", textAlign: "center", letterSpacing: -0.4 },
  subheading: { fontSize: 14, textAlign: "center", marginTop: -8 },
  notice: { marginTop: 4 },
  section: { gap: 6 },
  cta: { marginTop: 18 },
  welcome: { alignItems: "center", gap: 4, marginBottom: 8 },
  welcomeLabel: { fontSize: 11, fontWeight: "800", letterSpacing: 0.8 },
  welcomePhone: { fontSize: 18, fontWeight: "800" },
  changePhone: { fontSize: 13, fontWeight: "700" },
  pinTitle: { fontSize: 16, fontWeight: "800", textAlign: "center" },
  notYou: { alignItems: "center", paddingVertical: 14 },
  notYouText: { fontWeight: "700", fontSize: 14 },
  demo: { borderTopWidth: 1, paddingTop: 20, alignItems: "center", gap: 10 },
  demoLabel: { fontSize: 10, fontWeight: "800", letterSpacing: 0.8 },
  demoBtn: {
    borderRadius: 14, borderWidth: 1, paddingHorizontal: 20, paddingVertical: 12, alignItems: "center",
  },
  demoBtnText: { fontSize: 13, fontWeight: "800" },
});
