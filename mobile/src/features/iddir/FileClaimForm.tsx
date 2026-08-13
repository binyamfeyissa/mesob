import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from "react-native";
import { apiFetch } from "../../api/client";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { CheckmarkCircle02Icon, Camera01Icon } from "@hugeicons/core-free-icons";
import { colors, spacing, radius, shadow } from "../../theme/tokens";

interface FileClaimFormProps {
  groupId: string;
  onFiled: (claimId: string) => void;
}

const CLAIM_TYPES = [
  { id: "MEDICAL", label: "Medical" },
  { id: "FUNERAL", label: "Funeral" },
  { id: "ACCIDENT", label: "Accident" },
  { id: "OTHER", label: "Other" },
];

export function FileClaimForm({ groupId, onFiled }: FileClaimFormProps) {
  const [type, setType] = useState("MEDICAL");
  const [description, setDescription] = useState("");
  const [evidenceRef, setEvidenceRef] = useState("");
  const [loading, setLoading] = useState(false);
  const [isUploaded, setIsUploaded] = useState(false);

  const handleUploadDummy = () => {
    setIsUploaded(true);
    setEvidenceRef("uploaded_file_ref");
  };

  const handleFile = async () => {
    if (!type || !description.trim()) {
      Alert.alert("Validation", "Please describe the claim event.");
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<{ data: { claim_id: string; status: string } }>(
        `/iddir/groups/${groupId}/claims`,
        {
          method: "POST",
          body: JSON.stringify({ type, description, evidence_ref: evidenceRef }),
        }
      );
      onFiled(res.data.claim_id);
    } catch (e: any) {
      Alert.alert("Failed", e.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Claim Details</Text>
      <Text style={styles.subtitle}>Provide information about your claim request.</Text>

      <View style={styles.field}>
        <Text style={styles.label}>Claim Type</Text>
        <View style={styles.typeRow}>
          {CLAIM_TYPES.map((t) => {
            const isActive = type === t.id;
            return (
              <TouchableOpacity
                key={t.id}
                style={[styles.typeBtn, isActive && styles.typeBtnActive]}
                onPress={() => setType(t.id)}
              >
                <Text style={[styles.typeText, isActive && styles.typeTextActive]}>
                  {t.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Description</Text>
        <TextInput
          style={[styles.input, styles.textArea]}
          value={description}
          onChangeText={setDescription}
          placeholder="Describe the incident or reason..."
          placeholderTextColor={colors.textTertiary}
          multiline
          numberOfLines={4}
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Supporting Document / Evidence</Text>
        {isUploaded ? (
          <View style={styles.uploadedBox}>
            <HugeiconsIcon icon={CheckmarkCircle02Icon} size={24} color={colors.success} />
            <Text style={styles.uploadedText}>Document attached</Text>
            <TouchableOpacity onPress={() => { setIsUploaded(false); setEvidenceRef(""); }}>
              <Text style={styles.removeText}>Remove</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity style={styles.uploadBtn} onPress={handleUploadDummy}>
            <HugeiconsIcon icon={Camera01Icon} size={24} color={colors.textSecondary} />
            <Text style={styles.uploadBtnText}>Tap to attach photo or file</Text>
          </TouchableOpacity>
        )}
      </View>

      <TouchableOpacity
        style={[styles.submitBtn, loading && styles.disabled]}
        onPress={handleFile}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#FFF" />
        ) : (
          <Text style={styles.submitBtnText}>Submit Claim</Text>
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: spacing.md,
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
    color: colors.textPrimary,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: spacing.xl,
  },
  field: {
    marginBottom: spacing.lg,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.textPrimary,
    marginBottom: 8,
  },
  typeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  typeBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radius.pill,
    backgroundColor: "#F1F5F9",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  typeBtnActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  typeText: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.textSecondary,
  },
  typeTextActive: {
    color: "#FFF",
  },
  input: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    fontSize: 15,
    color: colors.textPrimary,
  },
  textArea: {
    height: 100,
    textAlignVertical: "top",
  },
  uploadBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderStyle: "dashed",
    borderRadius: radius.md,
    paddingVertical: 24,
  },
  uploadBtnText: {
    fontSize: 14,
    fontWeight: "500",
    color: colors.textSecondary,
  },
  uploadedBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F0FDF4",
    borderWidth: 1,
    borderColor: "#BBF7D0",
    borderRadius: radius.md,
    padding: spacing.md,
    gap: 12,
  },
  uploadedText: {
    flex: 1,
    fontSize: 15,
    fontWeight: "600",
    color: colors.success,
  },
  removeText: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.error,
  },
  submitBtn: {
    backgroundColor: colors.error, // Red for claims
    borderRadius: radius.md,
    height: 56,
    justifyContent: "center",
    alignItems: "center",
    marginTop: spacing.md,
    ...shadow.sm,
  },
  disabled: {
    opacity: 0.6,
  },
  submitBtnText: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "700",
  },
});
