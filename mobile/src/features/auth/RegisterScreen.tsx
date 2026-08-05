import { useState } from "react";
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ScrollView } from "react-native";
import { apiFetch } from "../../api/client";

interface RegisterScreenProps {
  onSuccess: (registrationId: string, msisdn: string, regionId: string, lang: string) => void;
}

const REGIONS = [
  { id: "00000000-0000-7000-8000-000000000001", name: "Addis Ababa" },
  { id: "00000000-0000-7000-8000-000000000002", name: "Oromia" },
  { id: "00000000-0000-7000-8000-000000000003", name: "Amhara" },
];

const LANGUAGES = [
  { id: "am", name: "Amharic" },
  { id: "en", name: "English" },
];

export function RegisterScreen({ onSuccess }: RegisterScreenProps) {
  const [msisdn, setMsisdn] = useState("");
  const [regionId, setRegionId] = useState(REGIONS[0].id);
  const [lang, setLang] = useState(LANGUAGES[0].id);
  const [loading, setLoading] = useState(false);

  const handleRegister = async () => {
    if (!msisdn.match(/^\+2519\d{8}$/)) {
      Alert.alert("Invalid number", "Enter a valid Ethiopian mobile number (+2519XXXXXXXX)");
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<{ data: { registration_id: string; otp_channel: string; expires_in: number } }>(
        "/identity/register",
        { method: "POST", body: JSON.stringify({ msisdn, lang }) }
      );
      onSuccess(res.data.registration_id, msisdn, regionId, lang);
    } catch (e: any) {
      Alert.alert("Error", e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>መሶብ ዋሌት / Mesob Wallet</Text>
      <Text style={styles.subtitle}>Register with your phone number</Text>
      
      <Text style={styles.label}>Phone Number (MSISDN)</Text>
      <TextInput
        style={styles.input}
        value={msisdn}
        onChangeText={setMsisdn}
        keyboardType="phone-pad"
        placeholder="+2519XXXXXXXX"
        accessibilityLabel="Ethiopian mobile phone number"
      />

      <Text style={styles.label}>Region</Text>
      <View style={styles.buttonRow}>
        {REGIONS.map((r) => (
          <TouchableOpacity 
            key={r.id} 
            style={[styles.selectBtn, regionId === r.id && styles.selectBtnActive]}
            onPress={() => setRegionId(r.id)}
          >
            <Text style={[styles.selectBtnText, regionId === r.id && styles.selectBtnTextActive]}>{r.name}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.label}>Language</Text>
      <View style={styles.buttonRow}>
        {LANGUAGES.map((l) => (
          <TouchableOpacity 
            key={l.id} 
            style={[styles.selectBtn, lang === l.id && styles.selectBtnActive]}
            onPress={() => setLang(l.id)}
          >
            <Text style={[styles.selectBtnText, lang === l.id && styles.selectBtnTextActive]}>{l.name}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <TouchableOpacity
        style={[styles.btn, loading && styles.btnDisabled]}
        onPress={handleRegister}
        disabled={loading}
        accessibilityRole="button"
        accessibilityLabel="Register"
      >
        <Text style={styles.btnText}>{loading ? "Sending OTP..." : "Register"}</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, backgroundColor: "#0F1B3D", padding: 24, justifyContent: "center" },
  title: { color: "#E6A817", fontSize: 24, fontWeight: "700", textAlign: "center", marginBottom: 8 },
  subtitle: { color: "rgba(255,255,255,0.7)", fontSize: 14, textAlign: "center", marginBottom: 32 },
  label: { color: "rgba(255,255,255,0.8)", fontSize: 13, marginBottom: 6 },
  input: {
    backgroundColor: "rgba(255,255,255,0.1)", borderRadius: 10, paddingHorizontal: 14,
    paddingVertical: 14, fontSize: 16, color: "#FFF", marginBottom: 20, borderWidth: 1, borderColor: "rgba(255,255,255,0.2)"
  },
  buttonRow: { flexDirection: "row", flexWrap: "wrap", marginBottom: 20, gap: 10 },
  selectBtn: {
    backgroundColor: "rgba(255,255,255,0.1)",
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
  },
  selectBtnActive: { backgroundColor: "#1B4FDE", borderColor: "#1B4FDE" },
  selectBtnText: { color: "rgba(255,255,255,0.7)", fontSize: 14 },
  selectBtnTextActive: { color: "#FFF", fontWeight: "600" },
  btn: { backgroundColor: "#1B4FDE", borderRadius: 10, paddingVertical: 16, alignItems: "center", marginTop: 10 },
  btnDisabled: { opacity: 0.5 },
  btnText: { color: "#FFF", fontWeight: "700", fontSize: 16 },
});
