import { useState } from "react";
import { View, StyleSheet } from "react-native";
import { LoginScreen } from "../../../../src/features/auth/LoginScreen";
import { RegisterScreen } from "../../../../src/features/auth/RegisterScreen";
import { OTPScreen } from "../../../../src/features/auth/OTPScreen";
import { SetPINScreen } from "../../../../src/features/auth/SetPINScreen";

type Step = "login" | "register" | "otp" | "setpin";

interface AuthScreenProps {
  onAuthenticated: () => void;
}

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [step, setStep] = useState<Step>("login");
  const [registrationId, setRegistrationId] = useState("");
  const [challengeToken, setChallengeToken] = useState("");
  const [msisdn, setMsisdn] = useState("");
  const [regionId, setRegionId] = useState("");
  const [lang, setLang] = useState("am");

  return (
    <View style={styles.container}>
      {step === "login" && (
        <LoginScreen onSuccess={onAuthenticated} onRegister={() => setStep("register")} />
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
        />
      )}
      {step === "otp" && (
        <OTPScreen registrationId={registrationId} onSuccess={(ct) => { setChallengeToken(ct); setStep("setpin"); }} />
      )}
      {step === "setpin" && (
        <SetPINScreen 
          challengeToken={challengeToken} 
          msisdn={msisdn}
          regionId={regionId}
          lang={lang}
          onSuccess={onAuthenticated} 
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({ container: { flex: 1 } });
