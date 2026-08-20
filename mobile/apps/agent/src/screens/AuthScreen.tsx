import { useState, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  Image,
  BackHandler,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { CallIcon, LockIcon, EyeIcon, EyeOffIcon } from "@hugeicons/core-free-icons";
import { apiFetch } from "../../../../src/api/client";
import { useAuthStore } from "../../../../src/lib/authStore";
import { colors } from "../../../../src/theme/tokens";
import { sanitizeEthiopianPhone, toFullMsisdn } from "../../../../src/components/PhoneInput";

const DEMO_AGENT = { msisdn: "+251911000004", pin: "111111" };

export function AuthScreen({ onAuthenticated }: { onAuthenticated: () => void }) {
  const { setSession } = useAuthStore();
  const [msisdn, setMsisdn] = useState("");
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [pinVisible, setPinVisible] = useState(false);
  const [step, setStep] = useState("login");
  const [error, setError] = useState<string | null>(null);

  const [storedMsisdn, setStoredMsisdn] = useState("");

  useEffect(() => {
    AsyncStorage.getItem("msisdn").then((val) => {
      if (val) setStoredMsisdn(val);
    });
  }, []);

  useEffect(() => {
    const onBackPress = () => {
      if (step === "otp" || step === "setpin") {
        setStep("register");
        return true;
      } else if (step === "register") {
        setStep("login");
        return true;
      }
      return false;
    };
    const backHandler = BackHandler.addEventListener("hardwareBackPress", onBackPress);
    return () => backHandler.remove();
  }, [step]);

  const doLogin = async (m: string, p: string) => {
    setLoading(true);
    setError(null);
    const fullMsisdn = m.startsWith("+251") ? m : toFullMsisdn(m);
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
        setError("Access Denied: This app is for agents only.");
        setLoading(false);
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

      onAuthenticated();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Try again");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.flex}>
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Logo */}
          <View style={styles.logoContainer}>
            <Image
              source={require("../../../../src/assets/images/mesob logo ver.png")}
              style={styles.logoImage}
            />
          </View>

          <Text style={styles.heading}>Mesob Agent Console</Text>
          <Text style={styles.subheading}>Log in with your registered agent credentials</Text>

          {/* Form Fields */}
          <View style={styles.fieldGroup}>
            {storedMsisdn ? (
              <View style={{ marginBottom: 24, alignItems: "center" }}>
                <Text style={styles.fieldLabel}>WELCOME BACK</Text>
                <Text style={{ fontSize: 18, fontWeight: "700", color: "#111827", marginTop: 4 }}>{storedMsisdn}</Text>
              </View>
            ) : (
              <>
                <Text style={styles.fieldLabel}>PHONE NUMBER</Text>
                <View style={styles.inputWrapper}>
                  <View style={styles.countryCode}>
                    <Text style={styles.flagEmoji}>🇪🇹</Text>
                    <Text style={styles.countryCodeText}>+251</Text>
                  </View>
                  <View style={styles.divider} />
                  <TextInput
                    style={styles.input}
                    value={msisdn}
                    onChangeText={(val) => setMsisdn(sanitizeEthiopianPhone(val))}
                    keyboardType="phone-pad"
                    placeholder="911 223 344"
                    placeholderTextColor="#9CA3AF"
                    autoComplete="tel"
                    maxLength={11}
                    accessibilityLabel="Phone number"
                  />
                </View>
              </>
            )}

            <Text style={[styles.fieldLabel, { marginTop: storedMsisdn ? 0 : 16 }]}>SECURITY PIN</Text>
            <View style={styles.inputWrapper}>
              <HugeiconsIcon icon={LockIcon} size={18} color="#6B7280" strokeWidth={1.8} style={styles.inputIcon} />
              <TextInput
                style={[styles.input, styles.inputFlex]}
                value={pin}
                onChangeText={setPin}
                keyboardType="number-pad"
                secureTextEntry={!pinVisible}
                maxLength={6}
                placeholder="••••••"
                placeholderTextColor="#9CA3AF"
                accessibilityLabel="PIN"
              />
              <TouchableOpacity onPress={() => setPinVisible((v) => !v)} style={styles.eyeBtn}>
                <HugeiconsIcon
                  icon={pinVisible ? EyeIcon : EyeOffIcon}
                  size={18}
                  color="#6B7280"
                  strokeWidth={1.8}
                />
              </TouchableOpacity>
            </View>
          </View>

          {error && (
            <View style={styles.errorContainer}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          {storedMsisdn && (
            <TouchableOpacity 
              style={{ alignItems: "center", marginBottom: 24 }}
              onPress={() => {
                AsyncStorage.clear();
                setStoredMsisdn("");
                setMsisdn("");
              }}
            >
              <Text style={{ color: "#EF4444", fontWeight: "700", fontSize: 14 }}>Not you? Log in as another agent</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={[styles.btn, loading && styles.btnDisabled]}
            onPress={() => {
              const targetMsisdn = storedMsisdn || msisdn;
              if (!targetMsisdn || !pin) { setError("Enter phone and PIN"); return; }
              doLogin(targetMsisdn, pin);
            }}
            disabled={loading}
            accessibilityRole="button"
          >
            {loading ? <ActivityIndicator color="#FFF" /> : <Text style={styles.btnText}>Log In as Agent</Text>}
          </TouchableOpacity>

          <View style={styles.demoSection}>
            <Text style={styles.demoLabel}>DEMO AGENT ACCOUNT</Text>
            <TouchableOpacity
              style={styles.demoBtn}
              onPress={() => doLogin(DEMO_AGENT.msisdn, DEMO_AGENT.pin)}
              disabled={loading}
              accessibilityRole="button"
            >
              <Text style={styles.demoBtnText}>Use Demo: {DEMO_AGENT.msisdn}</Text>
              <Text style={styles.demoBtnSub}>PIN: {DEMO_AGENT.pin}</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#FFFFFF" },
  flex: { flex: 1 },
  container: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 20, paddingBottom: 40 },
  errorContainer: {
    backgroundColor: "#FEF2F2",
    padding: 12,
    borderRadius: 8,
    marginBottom: 24,
    alignItems: "center",
  },
  errorText: {
    color: "#EF4444",
    fontSize: 14,
    fontWeight: "500",
  },
  
  logoContainer: {
    alignItems: "center",
    marginBottom: 20,
    marginTop: 10,
  },
  logoImage: {
    width: 110,
    height: 110,
    resizeMode: "contain",
  },
  heading: {
    fontSize: 26,
    fontWeight: "800",
    color: "#111827",
    textAlign: "center",
    marginBottom: 6,
  },
  subheading: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    marginBottom: 28,
  },
  fieldGroup: { marginBottom: 24 },
  fieldLabel: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.8,
    color: "#94A3B8",
    marginBottom: 8,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    paddingHorizontal: 16,
    height: 56,
  },
  countryCode: {
    flexDirection: "row",
    alignItems: "center",
    marginRight: 10,
  },
  countryCodeText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#111827",
    marginLeft: 6,
  },
  flagEmoji: { fontSize: 20 },
  divider: { width: 1, height: 26, backgroundColor: "#E5E7EB", marginRight: 12 },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, fontSize: 16, color: "#111827", height: "100%", fontWeight: "500" },
  inputFlex: { flex: 1 },
  eyeBtn: { padding: 4 },
  btn: {
    backgroundColor: "#1B4FDE",
    borderRadius: 16,
    height: 56,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#1B4FDE",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  btnDisabled: { opacity: 0.6 },
  btnText: { color: "#FFFFFF", fontSize: 16, fontWeight: "800" },
  demoSection: {
    marginTop: 32,
    paddingTop: 24,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
    alignItems: "center",
  },
  demoLabel: { fontSize: 10, fontWeight: "800", letterSpacing: 0.8, color: "#94A3B8", marginBottom: 12 },
  demoBtn: {
    backgroundColor: "#DBEAFE",
    borderRadius: 14,
    paddingHorizontal: 20,
    paddingVertical: 10,
    alignItems: "center",
  },
  demoBtnText: { fontSize: 13, fontWeight: "700", color: "#1E3A8A" },
  demoBtnSub: { fontSize: 11, color: "#3B82F6", marginTop: 2, fontWeight: "600" },
});
