import { useState, useEffect } from "react";
import { View, Text, TouchableOpacity, StyleSheet, Alert, SafeAreaView, ScrollView } from "react-native";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { ArrowLeft02Icon, LockIcon, Shield01Icon } from "@hugeicons/core-free-icons";
import { apiFetch } from "../../api/client";
import { CustomNumpad } from "../../components/CustomNumpad";

interface OTPScreenProps {
  registrationId: string;
  msisdn?: string;
  onSuccess: (challengeToken: string) => void;
  onBack?: () => void;
  isSignupFlow?: boolean;
}

export function OTPScreen({ registrationId, msisdn = "+251 9XX XXX XXX", onSuccess, onBack, isSignupFlow = true }: OTPScreenProps) {
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [timeLeft, setTimeLeft] = useState(45);

  useEffect(() => {
    if (timeLeft > 0) {
      const timer = setTimeout(() => setTimeLeft(timeLeft - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [timeLeft]);

  const handleVerify = async (code: string) => {
    if (code.length < 6) return;
    setLoading(true);
    try {
      const res = await apiFetch<{ data: { verified: boolean; challenge_token: string } }>(
        "/identity/verify-otp",
        { method: "POST", body: JSON.stringify({ registration_id: registrationId, otp: code }) }
      );
      if (!res.data.verified) { 
        Alert.alert("Wrong OTP", "Try again"); 
        setOtp("");
        return; 
      }
      onSuccess(res.data.challenge_token);
    } catch (e: any) {
      Alert.alert("Error", e.message);
      setOtp("");
    } finally {
      setLoading(false);
    }
  };

  const handlePressNumber = (num: string) => {
    if (otp.length < 6) {
      const newOtp = otp + num;
      setOtp(newOtp);
      if (newOtp.length === 6) {
        handleVerify(newOtp);
      }
    }
  };

  const handlePressBackspace = () => {
    if (otp.length > 0) {
      setOtp(otp.slice(0, -1));
    }
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onBack} style={styles.iconBtn}>
            <HugeiconsIcon icon={ArrowLeft02Icon} size={24} color="#111827" />
          </TouchableOpacity>
          {isSignupFlow && (
            <View style={styles.dotsContainer}>
              <View style={styles.dotFilled} />
              <View style={styles.dotLine} />
              <View style={styles.dotActive} />
              <View style={styles.dotLine} />
              <View style={styles.dotEmpty} />
            </View>
          )}
          <View style={{ width: 44 }} /> {/* Spacer */}
        </View>

        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} bounces={false}>
          
          {!isSignupFlow && (
            <View style={styles.lockIconContainer}>
              <View style={styles.lockIconCircle}>
                <HugeiconsIcon icon={LockIcon} size={32} color="#1B4FDE" />
              </View>
              <View style={styles.shieldBadge}>
                <HugeiconsIcon icon={Shield01Icon} size={14} color="#FFF" />
              </View>
            </View>
          )}

          <Text style={styles.title}>{isSignupFlow ? "Verify Your Number" : "Enter OTP"}</Text>
          <Text style={styles.subtitle}>
            We have sent a 6-digit code to{"\n"}{msisdn}
          </Text>

          {/* 6 Box Inputs */}
          <View style={styles.otpContainer}>
            {[0, 1, 2, 3, 4, 5].map((index) => {
              const isActive = otp.length === index;
              const hasValue = otp.length > index;
              return (
                <View 
                  key={index} 
                  style={[
                    styles.otpBox, 
                    isActive && styles.otpBoxActive,
                    hasValue && styles.otpBoxFilled
                  ]}
                >
                  <Text style={styles.otpText}>
                    {hasValue ? otp[index] : (isActive && !loading ? "|" : "")}
                  </Text>
                </View>
              );
            })}
          </View>

          {timeLeft > 0 ? (
            <Text style={styles.resendText}>
              Resend code in <Text style={styles.timerText}>{formatTime(timeLeft)}</Text>
            </Text>
          ) : (
            <TouchableOpacity onPress={() => {
              // Placeholder for resend OTP API call
              setTimeLeft(45);
              Alert.alert("Code resent", `We've sent a new code to ${msisdn}`);
            }}>
              <Text style={[styles.resendText, { color: "#1B4FDE", fontWeight: "600" }]}>
                Resend Code
              </Text>
            </TouchableOpacity>
          )}
        </ScrollView>

      </View>
      <CustomNumpad onPressNumber={handlePressNumber} onPressBackspace={handlePressBackspace} />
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
  dotLine: { width: 24, height: 2, backgroundColor: "#E5E7EB", marginHorizontal: 4 },
  content: {
    flexGrow: 1,
    alignItems: "center",
    paddingTop: 30,
  },
  lockIconContainer: {
    marginBottom: 24,
    position: "relative",
  },
  lockIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#EFF6FF", // light blue
    alignItems: "center",
    justifyContent: "center",
  },
  shieldBadge: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#F59E0B", // amber
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#FFFFFF",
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
  otpContainer: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 8,
    marginBottom: 32,
    width: "100%",
  },
  otpBox: {
    width: 45,
    height: 55,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
  },
  otpBoxActive: {
    borderColor: "#1B4FDE",
    borderWidth: 2,
  },
  otpBoxFilled: {
    borderColor: "#D1D5DB",
  },
  otpText: {
    fontSize: 24,
    fontWeight: "600",
    color: "#111827",
  },
  resendText: {
    fontSize: 14,
    color: "#6B7280",
  },
  timerText: {
    color: "#1B4FDE",
    fontWeight: "600",
  },
});
