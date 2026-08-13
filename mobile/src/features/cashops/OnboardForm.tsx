import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ActivityIndicator } from "react-native";
import { useState } from "react";
import { apiFetch } from "../../api/client";
import { colors } from "../../theme/tokens";

export function OnboardForm() {
  const [fan, setFan] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [regionId, setRegionId] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!fan.trim() || !regionId.trim()) {
      Alert.alert("Required fields", "Fayda Account Number and Region ID are required.");
      return;
    }
    setSubmitting(true);
    try {
      await apiFetch("/agent/onboard", {
        method: "POST",
        body: JSON.stringify({
          fan: fan.trim(),
          region_id: regionId.trim(),
          business_name: businessName.trim() || undefined,
        }),
      });
      Alert.alert(
        "Application Submitted",
        "Your agent onboarding request has been submitted for branch review. You will be notified once approved."
      );
      setFan(""); setBusinessName(""); setRegionId("");
    } catch (e: unknown) {
      Alert.alert("Error", e instanceof Error ? e.message : "Try again");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.wrapper}>
      <View style={styles.card}>
        <Text style={styles.title}>Agent Onboarding</Text>
        <Text style={styles.subtitle}>Submit customer application to register as a Mesob agent</Text>

        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>FAYDA ACCOUNT NUMBER (FAN) *</Text>
          <TextInput
            style={styles.fieldInput}
            value={fan}
            onChangeText={setFan}
            placeholder="FAN-1234-5678-9012"
            placeholderTextColor="#94A3B8"
            autoCapitalize="none"
            accessibilityLabel="Fayda Account Number"
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>REGION ID *</Text>
          <TextInput
            style={styles.fieldInput}
            value={regionId}
            onChangeText={setRegionId}
            placeholder="UUID of region"
            placeholderTextColor="#94A3B8"
            autoCapitalize="none"
            accessibilityLabel="Region ID"
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>BUSINESS NAME (OPTIONAL)</Text>
          <TextInput
            style={styles.fieldInput}
            value={businessName}
            onChangeText={setBusinessName}
            placeholder="e.g. Haile General Store"
            placeholderTextColor="#94A3B8"
            accessibilityLabel="Business name"
          />
        </View>

        <TouchableOpacity
          style={[styles.btn, submitting && styles.btnDisabled]}
          onPress={handleSubmit}
          disabled={submitting}
          accessibilityRole="button"
        >
          {submitting ? <ActivityIndicator color="#FFF" /> : <Text style={styles.btnText}>Submit Application</Text>}
        </TouchableOpacity>

        <Text style={styles.hint}>
          A branch officer will review the application and approve the float account.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { paddingHorizontal: 20 },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    borderColor: "#E8EDF3",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.03,
    shadowRadius: 12,
    elevation: 2,
  },
  title: { fontSize: 20, fontWeight: "800", color: "#1E293B", marginBottom: 4 },
  subtitle: { fontSize: 12, color: "#64748B", marginBottom: 20 },
  
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.7,
    color: "#94A3B8",
    marginBottom: 6,
  },
  fieldInput: {
    height: 50,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#DDE4EC",
    backgroundColor: "#F8FAFC",
    paddingHorizontal: 14,
    fontSize: 14,
    color: "#111827",
  },
  btn: {
    backgroundColor: colors.primary,
    borderRadius: 15,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 10,
  },
  btnDisabled: { opacity: 0.55 },
  btnText: { color: "#FFFFFF", fontWeight: "800", fontSize: 15 },
  hint: { fontSize: 11, color: "#94A3B8", textAlign: "center", marginTop: 14, lineHeight: 16 },
});
