import { useState, useEffect } from "react";
import { View, StyleSheet, BackHandler } from "react-native";
import { LoginScreen } from "../../../../src/features/auth/LoginScreen";
import { RegisterScreen } from "../../../../src/features/auth/RegisterScreen";
import { OTPScreen } from "../../../../src/features/auth/OTPScreen";
import { SetPINScreen } from "../../../../src/features/auth/SetPINScreen";
import { useKinetikTheme } from "../../../../src/lib/kinetik/tokens/theme";

type Step = "login" | "register" | "otp" | "setpin";

interface AuthScreenProps {
  onAuthenticated: () => void;
  expectedRole?: string;
}

export function AuthScreen({ onAuthenticated, expectedRole }: AuthScreenProps) {
  const { colors } = useKinetikTheme();
  const [step, setStep] = useState<Step>("login");
  const [registrationId, setRegistrationId] = useState("");
  const [challengeToken, setChallengeToken] = useState("");
  const [msisdn, setMsisdn] = useState("");
  const [regionId, setRegionId] = useState("");
  const [lang, setLang] = useState("am");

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

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {step === "login" && (
        <LoginScreen onSuccess={onAuthenticated} onRegister={() => setStep("register")} expectedRole={expectedRole} />
      )}
      {step === "register" && (
        <RegisterScreen 
          onSuccess={(rid, m, r, l) => { 
            setRegistrationId(rid); 
            setMsisdn(m);
            setRegionId(r);
            setLang(l);
            setStep("otp"); 
          }}
          onLogin={() => setStep("login")}
          onBack={() => setStep("login")}
        />
      )}
      {step === "otp" && (
        <OTPScreen 
          registrationId={registrationId}
          msisdn={msisdn || undefined}
          onSuccess={(ct) => { setChallengeToken(ct); setStep("setpin"); }} 
          onBack={() => setStep("register")}
        />
      )}
      {step === "setpin" && (
        <SetPINScreen 
          challengeToken={challengeToken} 
          msisdn={msisdn}
          regionId={regionId}
          lang={lang}
          onSuccess={onAuthenticated}
          onBack={() => setStep("register")}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({ container: { flex: 1 } });
