import { useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet, Alert, SafeAreaView, ScrollView } from "react-native";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { ArrowLeft02Icon, LockIcon, Shield01Icon } from "@hugeicons/core-free-icons";
import { apiFetch } from "../../api/client";
import { useAuthStore } from "../../lib/authStore";
import { storePin } from "../../utils/pin";
import { CustomNumpad } from "../../components/CustomNumpad";

interface SetPINScreenProps {
  challengeToken: string;
  msisdn: string;
  regionId: string;
  lang: string;
  onSuccess: () => void;
  onBack?: () => void;
}

export function SetPINScreen({ challengeToken, msisdn, regionId, lang, onSuccess, onBack }: SetPINScreenProps) {
  const { setSession } = useAuthStore();
  const [step, setStep] = useState<"create" | "confirm">("create");
  const [pin, setPin] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);

  const currentPin = step === "create" ? pin : confirm;

  const handlePressNumber = (num: string) => {
    if (currentPin.length < 6) {
      if (step === "create") {
        const newPin = pin + num;
        setPin(newPin);
        if (newPin.length === 6) {
          setTimeout(() => setStep("confirm"), 300); // slight delay for visual feedback
        }
      } else {
        const newConfirm = confirm + num;
        setConfirm(newConfirm);
        if (newConfirm.length === 6) {
          // Can't call handleSetPIN directly here due to closure, but we can trigger it in an effect or let the user hit Continue.
          // Let's just let it be fully filled, and if they press finish, it completes.
          // Wait, we CAN call handleSetPIN if we just pass the right values. But `confirm` state might not be updated in the closure.
          // Instead, we can just use `newConfirm`.
          setTimeout(() => {
            if (pin !== newConfirm) {
              Alert.alert("PINs do not match");
              setConfirm("");
            } else {
              // Auto-finish on exact match!
              handleSetPIN(newConfirm);
            }
          }, 300);
        }
      }
    }
  };

  const handlePressBackspace = () => {
    if (currentPin.length > 0) {
      if (step === "create") setPin(pin.slice(0, -1));
      else setConfirm(confirm.slice(0, -1));
    }
  };

  const handleNext = () => {
    if (step === "create") {
      if (pin.length < 4) { Alert.alert("PIN must be at least 4 digits"); return; }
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
      Alert.alert("PINs do not match"); 
      setConfirm(""); 
      return; 
    }

    setLoading(true);
    try {
      const res = await apiFetch<{
        data: { access_token: string; refresh_token: string; user_id: string; role: string; kyc_tier: number; wallet_account_id?: string };
      }>("/identity/set-pin", {
        method: "POST",
        body: JSON.stringify({ 
          challenge_token: challengeToken, 
          msisdn, 
          pin, 
          region_id: regionId, 
          lang 
        }),
      });
      await storePin(pin);
      setSession({
        accessToken: res.data.access_token,
        refreshToken: res.data.refresh_token,
        role: res.data.role,
        userId: res.data.user_id,
        kycTier: res.data.kyc_tier,
        msisdn, // Store the phone number instead of empty
        walletAccountId: res.data.wallet_account_id ?? "",
      });
      onSuccess();
    } catch (e: unknown) {
      Alert.alert("Error", e instanceof Error ? e.message : "Failed to set PIN");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={handleBack} style={styles.iconBtn}>
            <HugeiconsIcon icon={ArrowLeft02Icon} size={24} color="#111827" />
          </TouchableOpacity>
          <View style={styles.dotsContainer}>
            <View style={styles.dotFilled} />
            <View style={styles.dotLine} />
            <View style={styles.dotFilled} />
            <View style={styles.dotLine} />
            <View style={step === "create" ? styles.dotActive : styles.dotFilled} />
            <View style={styles.dotLine} />
            <View style={step === "confirm" ? styles.dotActive : styles.dotEmpty} />
          </View>
          <View style={{ width: 44 }} /> {/* Spacer */}
        </View>

        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} bounces={false}>
          <Text style={styles.title}>
            {step === "create" ? "Create Your PIN" : "Confirm Your PIN"}
          </Text>
          <Text style={styles.subtitle}>
            {step === "create" 
              ? "Create a 6-digit PIN to secure\nyour Mesob Wallet" 
              : "Re-enter your 6-digit PIN\nto confirm"}
          </Text>

          {/* Dot Indicators */}
          <View style={styles.pinContainer}>
            {[0, 1, 2, 3, 4, 5].map((index) => {
              const hasValue = currentPin.length > index;
              return (
                <View 
                  key={index} 
                  style={[styles.pinBox, hasValue && styles.pinBoxFilled]}
                >
                  {hasValue && <View style={styles.pinDot} />}
                </View>
              );
            })}
          </View>

          {/* Banner */}
          {step === "create" && (
            <View style={styles.banner}>
              <View style={styles.bannerIcon}>
                <HugeiconsIcon icon={LockIcon} size={24} color="#FFF" />
                <View style={styles.bannerShield}>
                  <HugeiconsIcon icon={Shield01Icon} size={10} color="#FFF" />
                </View>
              </View>
              <View style={styles.bannerTextContainer}>
                <Text style={styles.bannerTitle}>Keep your PIN safe</Text>
                <Text style={styles.bannerDesc}>Never share your PIN with anyone.</Text>
              </View>
            </View>
          )}

        </ScrollView>

      </View>

      <View style={styles.bottomContainer}>
        <CustomNumpad onPressNumber={handlePressNumber} onPressBackspace={handlePressBackspace} />
        <View style={styles.btnWrapper}>
          <TouchableOpacity
            style={[styles.primaryBtn, loading && styles.btnDisabled]}
            onPress={handleNext}
            disabled={loading}
          >
            <Text style={styles.primaryBtnText}>
              {loading ? "Please wait..." : (step === "create" ? "Continue" : "Finish")}
            </Text>
          </TouchableOpacity>
        </View>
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
  dotsContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  dotFilled: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#1B4FDE" },
  dotActive: { width: 10, height: 10, borderRadius: 5, backgroundColor: "#1B4FDE", borderWidth: 2, borderColor: "#D1DBF9" },
  dotEmpty: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#E5E7EB" },
  dotLine: { width: 12, height: 2, backgroundColor: "#E5E7EB", marginHorizontal: 4 },
  content: {
    flexGrow: 1,
    alignItems: "center",
    paddingTop: 30,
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
  pinContainer: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 12,
    marginBottom: 40,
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
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#F3F4F6",
    borderRadius: 16,
    padding: 16,
    width: "100%",
  },
  bannerIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#1B4FDE",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16,
    position: "relative",
  },
  bannerShield: {
    position: "absolute",
    bottom: -2,
    right: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#F59E0B",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#FFFFFF",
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
  bottomContainer: {
    backgroundColor: "#F3F4F6",
  },
  btnWrapper: {
    paddingHorizontal: 24,
    paddingBottom: 24,
    backgroundColor: "#F3F4F6",
    paddingTop: 10,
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
});
