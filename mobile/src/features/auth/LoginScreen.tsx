import { useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet, Alert, SafeAreaView, Switch, Image, TextInput, ScrollView, Pressable } from "react-native";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { apiFetch } from "../../api/client";
import { useAuthStore } from "../../lib/authStore";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect } from "react";
import { getStoredRawPin, storePin } from "../../utils/pin";
import * as LocalAuthentication from "expo-local-authentication";
import { CustomNumpad } from "../../components/CustomNumpad";

interface LoginScreenProps {
  onSuccess: () => void;
  onRegister: () => void;
}

import { sanitizeEthiopianPhone } from "../../components/PhoneInput";

const DEMO_ACCOUNTS = [
  { label: "User (T2)", msisdn: "+251911000005", pin: "111111" },
  { label: "Agent", msisdn: "+251911000004", pin: "111111" },
];

export function LoginScreen({ onSuccess, onRegister }: LoginScreenProps) {
  const { setSession } = useAuthStore();
  const [storedMsisdn, setStoredMsisdn] = useState("");
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [biometricsEnabled, setBiometricsEnabled] = useState(false);
  const [lang, setLang] = useState("EN");

  const [loginStep, setLoginStep] = useState<"phone" | "pin">("pin");
  const [inputMsisdn, setInputMsisdn] = useState("");
  const [isNumpadVisible, setIsNumpadVisible] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem("msisdn").then((val) => {
      if (val) {
        setStoredMsisdn(val);
        setLoginStep("pin");
      } else {
        setLoginStep("phone");
      }
    });
  }, []);

  const doLogin = async (m: string, p: string) => {
    setLoading(true);
    try {
      const res = await apiFetch<{
        data: { access_token: string; refresh_token: string; role: string; kyc_tier: number; user_id: string; wallet_account_id?: string };
      }>("/identity/login", { method: "POST", body: JSON.stringify({ msisdn: m, pin: p }) });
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
      Alert.alert("Login failed", e instanceof Error ? e.message : "Try again");
      setPin("");
    } finally {
      setLoading(false);
    }
  };

  const handleBiometricAuth = async () => {
    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      if (!hasHardware) {
        Alert.alert("Error", "Biometric hardware not available");
        return;
      }
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();
      if (!isEnrolled) {
        Alert.alert("Error", "No biometrics enrolled on this device");
        return;
      }
      const auth = await LocalAuthentication.authenticateAsync({
        promptMessage: "Login to Mesob Wallet",
        fallbackLabel: "Use PIN",
      });
      if (auth.success) {
        const rawPin = await getStoredRawPin();
        if (rawPin) {
          doLogin(storedMsisdn || DEMO_ACCOUNTS[0].msisdn, rawPin);
        } else {
          Alert.alert("Error", "No PIN stored for biometric login. Please login with PIN first.");
        }
      }
    } catch (e: any) {
      Alert.alert("Biometric Auth Failed", e.message);
    }
  };

  const handlePressNumber = (num: string) => {
    if (pin.length < 6 && !loading) {
      const newPin = pin + num;
      setPin(newPin);
      if (newPin.length === 6) {
        // Auto-login if we have a stored phone number, else use demo for now
        doLogin(storedMsisdn || DEMO_ACCOUNTS[0].msisdn, newPin);
      }
    }
  };

  const handlePressBackspace = () => {
    if (pin.length > 0 && !loading) {
      setPin(pin.slice(0, -1));
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        
        {/* Header */}
        <View style={styles.header}>
          <View style={{ width: 44 }} /> {/* Spacer */}
          <TouchableOpacity style={styles.langBtn}>
            <Text style={styles.langText}>{lang}</Text>
            <HugeiconsIcon icon={ArrowDown01Icon} size={16} color="#111827" />
          </TouchableOpacity>
        </View>

        <ScrollView 
          contentContainerStyle={[
            styles.content, 
            isNumpadVisible ? { paddingBottom: 350 } : { paddingBottom: 20 }
          ]} 
          showsVerticalScrollIndicator={false} 
          bounces={false}
        >
          {/* Logo */}
          <View style={styles.logoContainer}>
            <Image source={require("../../assets/images/mesob logo ver.png")} style={styles.logoImage} />
          </View>

          {loginStep === "phone" ? (
            <>
              <Text style={styles.title}>Log In to Your Account</Text>
              <Text style={styles.subtitle}>Welcome back to Mesob Wallet</Text>

              {/* Phone Input */}
              <View style={styles.inputContainer}>
                <View style={styles.countryCode}>
                  <Text style={styles.flagEmoji}>🇪🇹</Text>
                  <Text style={styles.countryCodeText}>+251</Text>
                  <HugeiconsIcon icon={ArrowDown01Icon} size={16} color="#6B7280" />
                </View>
                <View style={styles.divider} />
                <TextInput
                  style={styles.input}
                  value={inputMsisdn}
                  onChangeText={(val) => setInputMsisdn(sanitizeEthiopianPhone(val))}
                  keyboardType="phone-pad"
                  placeholder="9XX XXX XXX"
                  placeholderTextColor="#9CA3AF"
                  maxLength={10}
                />
              </View>

              <TouchableOpacity
                style={[styles.primaryBtn, loading && styles.btnDisabled]}
                onPress={() => {
                  let formattedMsisdn = inputMsisdn;
                  if (formattedMsisdn.startsWith("9") && formattedMsisdn.length === 9) {
                    formattedMsisdn = `+251${formattedMsisdn}`;
                  } else if (formattedMsisdn.startsWith("09") && formattedMsisdn.length === 10) {
                    formattedMsisdn = `+251${formattedMsisdn.substring(1)}`;
                  }
                  if (!formattedMsisdn.match(/^\+2519\d{8}$/)) {
                    Alert.alert("Invalid number", "Enter a valid Ethiopian mobile number");
                    return;
                  }
                  setStoredMsisdn(formattedMsisdn);
                  setLoginStep("pin");
                }}
              >
                <Text style={styles.primaryBtnText}>Continue</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <Text style={styles.title}>Enter Your PIN</Text>
              <Text style={styles.subtitle}>{loading ? "Signing in..." : `Welcome back ${storedMsisdn}`}</Text>

              {/* Dot Indicators */}
              <TouchableOpacity activeOpacity={0.8} style={styles.pinContainer} onPress={() => setIsNumpadVisible(true)}>
                {[0, 1, 2, 3, 4, 5].map((index) => {
                  const hasValue = pin.length > index;
                  return (
                    <View 
                      key={index} 
                      style={[styles.pinBox, hasValue && styles.pinBoxFilled]}
                    >
                      {hasValue && <View style={styles.pinDot} />}
                    </View>
                  );
                })}
              </TouchableOpacity>

              {/* Biometrics Banner */}
              <TouchableOpacity style={styles.banner} onPress={handleBiometricAuth}>
                <View style={styles.bannerIcon}>
                  <Text style={{ fontSize: 24, color: "#1B4FDE" }}>🔓</Text>
                </View>
                <View style={styles.bannerTextContainer}>
                  <Text style={styles.bannerTitle}>Use Biometrics</Text>
                  <Text style={styles.bannerDesc}>Login faster and more securely</Text>
                </View>
                <Switch
                  value={biometricsEnabled}
                  onValueChange={(val) => {
                    setBiometricsEnabled(val);
                    if (val) handleBiometricAuth();
                  }}
                  trackColor={{ false: "#E5E7EB", true: "#FCD34D" }}
                  thumbColor={biometricsEnabled ? "#FFFFFF" : "#FFFFFF"}
                  ios_backgroundColor="#E5E7EB"
                />
              </TouchableOpacity>

              <View style={{flexDirection: "row", justifyContent: "space-between", width: "100%", marginTop: 8}}>
                <TouchableOpacity onPress={() => {
                  AsyncStorage.removeItem("msisdn");
                  setStoredMsisdn("");
                  setLoginStep("phone");
                  setPin("");
                }}>
                  <Text style={{color: "#EF4444", fontWeight: "700", fontSize: 15}}>Log out</Text>
                </TouchableOpacity>
                <TouchableOpacity>
                  <Text style={styles.forgotText}>Forgot PIN?</Text>
                </TouchableOpacity>
              </View>
            </>
          )}
          
          <TouchableOpacity onPress={onRegister} style={styles.registerRow}>
            <Text style={styles.registerText}>New user? <Text style={styles.registerLink}>Register here</Text></Text>
          </TouchableOpacity>
        </ScrollView>

      </View>

      <View style={styles.bottomContainer}>
        {loginStep === "pin" && isNumpadVisible && (
          <>
            {/* DEMO ACCOUNTS (Preserved) */}
        <View style={styles.demoRow}>
          {DEMO_ACCOUNTS.map((a) => (
            <TouchableOpacity
              key={a.label}
              style={styles.demoBtn}
              onPress={() => doLogin(a.msisdn, a.pin)}
              disabled={loading}
            >
              <Text style={styles.demoBtnText}>Demo: {a.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <CustomNumpad onPressNumber={handlePressNumber} onPressBackspace={handlePressBackspace} />
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#FFFFFF" },
  container: { flex: 1, paddingHorizontal: 24 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 16,
  },
  langBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    gap: 4,
  },
  langText: { fontSize: 14, fontWeight: "600", color: "#111827" },
  content: {
    flexGrow: 1,
  },
  pressableContent: {
    flexGrow: 1,
    alignItems: "center",
    paddingTop: 10,
    paddingBottom: 20,
    width: "100%",
  },
  logoContainer: {
    alignItems: "center",
    marginBottom: 24,
  },
  logoImage: {
    width: 120,
    height: 120,
    resizeMode: "contain",
  },
  title: {
    fontSize: 26,
    fontWeight: "800",
    color: "#111827",
    textAlign: "center",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    color: "#6B7280",
    textAlign: "center",
    marginBottom: 32,
  },
  pinContainer: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 12,
    marginBottom: 32,
  },
  pinBox: {
    width: 45,
    height: 55,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
  },
  pinBoxFilled: {
    borderColor: "#1B4FDE",
  },
  pinDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: "#1B4FDE",
  },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 16,
    padding: 16,
    width: "100%",
    marginBottom: 24,
  },
  bannerIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#EFF6FF", // very light blue
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16,
  },
  bannerTextContainer: {
    flex: 1,
  },
  bannerTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 2,
  },
  bannerDesc: {
    fontSize: 13,
    color: "#6B7280",
  },
  forgotText: {
    color: "#1B4FDE",
    fontWeight: "700",
    fontSize: 15,
  },
  registerRow: {
    marginTop: 20,
  },
  registerText: {
    color: "#6B7280",
    fontSize: 14,
  },
  registerLink: {
    color: "#1B4FDE",
    fontWeight: "600",
  },
  bottomContainer: {
    backgroundColor: "#F3F4F6",
  },
  demoRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 12,
    paddingTop: 12,
    backgroundColor: "#F3F4F6",
  },
  demoBtn: {
    backgroundColor: "#DBEAFE",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
  },
  demoBtnText: {
    color: "#1E3A8A",
    fontWeight: "600",
    fontSize: 12,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 16,
    height: 60,
    marginBottom: 24,
    backgroundColor: "#FFFFFF",
    width: "100%",
  },
  countryCode: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    gap: 6,
  },
  flagEmoji: { fontSize: 18 },
  countryCodeText: { fontSize: 16, fontWeight: "600", color: "#111827" },
  divider: { width: 1, height: 30, backgroundColor: "#E5E7EB" },
  input: {
    flex: 1,
    height: "100%",
    paddingHorizontal: 16,
    fontSize: 16,
    color: "#111827",
    fontWeight: "500",
  },
  primaryBtn: {
    backgroundColor: "#1B4FDE",
    borderRadius: 16,
    height: 56,
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
    marginBottom: 24,
  },
  btnDisabled: { opacity: 0.6 },
  primaryBtnText: { color: "#FFFFFF", fontSize: 16, fontWeight: "700" },
});
