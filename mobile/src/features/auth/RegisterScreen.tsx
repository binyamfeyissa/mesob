import { useState } from "react";
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, Image, SafeAreaView, ScrollView } from "react-native";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { ArrowLeft02Icon, ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { apiFetch } from "../../api/client";
import { sanitizeEthiopianPhone } from "../../components/PhoneInput";

interface RegisterScreenProps {
  onSuccess: (registrationId: string, msisdn: string, regionId: string, lang: string) => void;
  onBack?: () => void;
  onLogin?: () => void;
}

const DEFAULT_REGION = "00000000-0000-7000-8000-000000000001"; // Default to Addis Ababa

export function RegisterScreen({ onSuccess, onBack, onLogin }: RegisterScreenProps) {
  const [msisdn, setMsisdn] = useState("");
  const [loading, setLoading] = useState(false);
  const [lang, setLang] = useState("EN");

  const handleRegister = async () => {
    // Basic validation, prepend +251 if not present
    let formattedMsisdn = msisdn;
    if (formattedMsisdn.startsWith("9") && formattedMsisdn.length === 9) {
      formattedMsisdn = `+251${formattedMsisdn}`;
    } else if (formattedMsisdn.startsWith("09") && formattedMsisdn.length === 10) {
      formattedMsisdn = `+251${formattedMsisdn.substring(1)}`;
    }
    
    if (!formattedMsisdn.match(/^\+2519\d{8}$/)) {
      Alert.alert("Invalid number", "Enter a valid Ethiopian mobile number");
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch<{ data: { registration_id: string; otp_channel: string; expires_in: number } }>(
        "/identity/register",
        { method: "POST", body: JSON.stringify({ msisdn: formattedMsisdn, lang: lang.toLowerCase() }) }
      );
      onSuccess(res.data.registration_id, formattedMsisdn, DEFAULT_REGION, lang.toLowerCase());
    } catch (e: any) {
      if (e.message?.includes("active account already exists") || e.message?.includes("MSISDN_TAKEN")) {
        Alert.alert(
          "Account Exists", 
          "This phone number is already registered with Mesob.",
          [
            { text: "Cancel", style: "cancel" },
            { text: "Log In", onPress: onLogin }
          ]
        );
      } else {
        Alert.alert("Error", e.message);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onBack} style={styles.iconBtn}>
            <HugeiconsIcon icon={ArrowLeft02Icon} size={24} color="#111827" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.langBtn}>
            <Text style={styles.langText}>{lang}</Text>
            <HugeiconsIcon icon={ArrowDown01Icon} size={16} color="#111827" />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} bounces={false}>
          {/* Logo */}
          <View style={styles.logoContainer}>
            <Image source={require("../../assets/images/mesob logo ver.png")} style={styles.logoImage} />
          </View>

          <Text style={styles.title}>Create Your Account</Text>
          <Text style={styles.subtitle}>Let's get you started with{"\n"}Mesob Wallet</Text>

          {/* Phone Input */}
          <View style={styles.inputContainer}>
            <View style={styles.countryCode}>
              {/* Fallback for flag if we don't have an asset */}
              <Text style={styles.flagEmoji}>🇪🇹</Text>
              <Text style={styles.countryCodeText}>+251</Text>
              <HugeiconsIcon icon={ArrowDown01Icon} size={16} color="#6B7280" />
            </View>
            <View style={styles.divider} />
            <TextInput
              style={styles.input}
              value={msisdn}
              onChangeText={(val) => setMsisdn(sanitizeEthiopianPhone(val))}
              keyboardType="phone-pad"
              placeholder="9XX XXX XXX"
              placeholderTextColor="#9CA3AF"
              maxLength={10}
            />
          </View>

          {/* Continue Button */}
          <TouchableOpacity
            style={[styles.primaryBtn, loading && styles.btnDisabled]}
            onPress={handleRegister}
            disabled={loading}
          >
            <Text style={styles.primaryBtnText}>{loading ? "Sending..." : "Continue"}</Text>
          </TouchableOpacity>


          {/* Login Link */}
          <TouchableOpacity onPress={onLogin} style={{alignItems: 'center', marginTop: 16}}>
            <Text style={styles.loginText}>Already have an account? <Text style={styles.linkText}>Log in</Text></Text>
          </TouchableOpacity>

          <View style={{ flex: 1, minHeight: 40 }} />

          {/* Footer */}
          <View style={styles.footer}>
            <Text style={styles.footerText}>
              By continuing, you agree to our{"\n"}
              <Text style={styles.linkText}>Terms of Service</Text> and <Text style={styles.linkText}>Privacy Policy</Text>
            </Text>
          </View>
        </ScrollView>
        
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
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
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
    paddingTop: 20,
  },
  logoContainer: {
    alignItems: "center",
    marginBottom: 32,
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
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 15,
    color: "#6B7280",
    textAlign: "center",
    marginBottom: 40,
    lineHeight: 22,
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
  },
  countryCode: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    gap: 6,
  },
  flagEmoji: {
    fontSize: 18,
  },
  countryCodeText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#111827",
  },
  divider: {
    width: 1,
    height: 30,
    backgroundColor: "#E5E7EB",
  },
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
  },
  btnDisabled: { opacity: 0.6 },
  primaryBtnText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  orDivider: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 24,
    paddingHorizontal: 20,
  },
  orLine: {
    flex: 1,
    height: 1,
    backgroundColor: "#E5E7EB",
  },
  orText: {
    color: "#9CA3AF",
    paddingHorizontal: 12,
    fontSize: 14,
  },
  googleBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 16,
    height: 56,
    backgroundColor: "#FFFFFF",
  },
  googleIcon: {
    width: 20,
    height: 20,
    marginRight: 12,
  },
  googleBtnText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#111827",
  },
  footer: {
    paddingBottom: 24,
  },
  footerText: {
    textAlign: "center",
    color: "#6B7280",
    fontSize: 13,
    lineHeight: 20,
  },
  linkText: {
    color: "#1B4FDE",
    fontWeight: "600",
  },
  loginText: {
    color: "#6B7280",
    fontSize: 14,
  },
});
