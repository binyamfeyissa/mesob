import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
} from "react-native";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "../../api/client";
import { useAuthStore } from "../../lib/authStore";
import { HugeiconsIcon } from "@hugeicons/react-native";
import {
  ArrowLeft01Icon,
  CheckmarkCircle02Icon,
  InformationCircleIcon,
} from "@hugeicons/core-free-icons";
import { colors, spacing, radius, shadow } from "../../theme/tokens";

interface CreateIddirPayload {
  name: string;
  description: string;
  premium_minor: number;
  benefit_minor: number;
  frequency: string;
  will_contribute?: boolean;
}

async function createIddirGroup(payload: CreateIddirPayload): Promise<{ data: { group_id: string } }> {
  return apiFetch("/iddir/groups", { method: "POST", body: JSON.stringify(payload) });
}

const FREQUENCIES = [
  { key: "WEEKLY", label: "Weekly" },
  { key: "MONTHLY", label: "Monthly" },
  { key: "QUARTERLY", label: "Quarterly" },
];

interface Props {
  onDone: (groupId?: string) => void;
}

export function CreateIddirForm({ onDone }: Props) {
  const [step, setStep] = useState(1);
  const isAgent = useAuthStore((s) => s.user?.role === "AGENT");
  const maxFormStep = isAgent ? 4 : 3;
  const reviewStepNum = maxFormStep;
  const successStepNum = maxFormStep + 1;
  const willContributeStepNum = isAgent ? 3 : -1;

  // Form State
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [premiumETB, setPremiumETB] = useState("");
  const [benefitETB, setBenefitETB] = useState("");
  const [frequency, setFrequency] = useState("MONTHLY");
  const [willContribute, setWillContribute] = useState(true);

  const [groupId, setGroupId] = useState("");

  const queryClient = useQueryClient();

  const { mutate, isPending } = useMutation({
    mutationFn: createIddirGroup,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["iddir-groups"] });
      setGroupId(data.data.group_id);
      setStep(successStepNum);
    },
    onError: (e: any) => {
      // In a real app we'd show an error toast here
      alert(e?.message ?? "Could not create Iddir group.");
    },
  });

  const goNext = () => setStep((s) => (s + 1) as any);
  const goBack = () => setStep((s) => (s - 1) as any);

  const handleSubmit = () => {
    const premCents = Math.round(parseFloat(premiumETB) * 100);
    const benCents = Math.round(parseFloat(benefitETB) * 100);
    mutate({
      name: name.trim(),
      description: description.trim(),
      premium_minor: premCents,
      benefit_minor: benCents,
      frequency,
      will_contribute: willContribute,
    });
  };

  const renderStepIndicator = () => (
    <View style={styles.stepIndicator}>
      <View style={[styles.stepDot, step >= 1 && styles.stepDotActive]} />
      <View style={[styles.stepLine, step >= 2 && styles.stepLineActive]} />
      <View style={[styles.stepDot, step >= 2 && styles.stepDotActive]} />
      {isAgent && (
        <>
          <View style={[styles.stepLine, step >= 3 && styles.stepLineActive]} />
          <View style={[styles.stepDot, step >= 3 && styles.stepDotActive]} />
        </>
      )}
      <View style={[styles.stepLine, step >= reviewStepNum && styles.stepLineActive]} />
      <View style={[styles.stepDot, step >= reviewStepNum && styles.stepDotActive]} />
    </View>
  );

  const renderStep1 = () => (
    <View style={styles.stepContent}>
      <Text style={styles.stepTitle}>Basic Information</Text>
      <Text style={styles.stepSubtitle}>Provide details about the Iddir group</Text>

      <View style={styles.field}>
        <Text style={styles.label}>Group Name</Text>
        <TextInput
          style={styles.input}
          value={name}
          onChangeText={setName}
          placeholder="e.g. Family Iddir"
          placeholderTextColor={colors.textTertiary}
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Description (optional)</Text>
        <TextInput
          style={[styles.input, styles.textArea]}
          value={description}
          onChangeText={setDescription}
          placeholder="What is this Iddir for?"
          placeholderTextColor={colors.textTertiary}
          multiline
          numberOfLines={3}
          maxLength={100}
        />
        <Text style={styles.charCount}>{description.length}/100</Text>
      </View>

      <TouchableOpacity
        style={[styles.primaryBtn, !name.trim() && styles.btnDisabled]}
        disabled={!name.trim()}
        onPress={goNext}
      >
        <Text style={styles.primaryBtnText}>Continue</Text>
      </TouchableOpacity>
    </View>
  );

  const renderStep2 = () => (
    <View style={styles.stepContent}>
      <Text style={styles.stepTitle}>Contribution & Benefit</Text>
      <Text style={styles.stepSubtitle}>Set how much members pay and receive</Text>

      <View style={styles.field}>
        <Text style={styles.label}>Contribution Amount (ETB)</Text>
        <TextInput
          style={styles.input}
          value={premiumETB}
          onChangeText={setPremiumETB}
          placeholder="e.g. 500"
          placeholderTextColor={colors.textTertiary}
          keyboardType="decimal-pad"
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Frequency</Text>
        <View style={styles.segmentRow}>
          {FREQUENCIES.map((f) => {
            const isActive = frequency === f.key;
            return (
              <TouchableOpacity
                key={f.key}
                style={[styles.segment, isActive && styles.segmentActive]}
                onPress={() => setFrequency(f.key)}
              >
                <Text style={[styles.segmentLabel, isActive && styles.segmentLabelActive]}>
                  {f.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Payout Benefit (ETB)</Text>
        <TextInput
          style={styles.input}
          value={benefitETB}
          onChangeText={setBenefitETB}
          placeholder="e.g. 10000"
          placeholderTextColor={colors.textTertiary}
          keyboardType="decimal-pad"
        />
      </View>

      <View style={styles.infoBox}>
        <HugeiconsIcon icon={InformationCircleIcon} size={20} color="#1E3A8A" />
        <Text style={styles.infoText}>
          The benefit is the maximum amount paid to a member for an approved claim.
        </Text>
      </View>

      <TouchableOpacity
        style={[styles.primaryBtn, (!premiumETB || !benefitETB) && styles.btnDisabled]}
        disabled={!premiumETB || !benefitETB}
        onPress={goNext}
      >
        <Text style={styles.primaryBtnText}>Continue</Text>
      </TouchableOpacity>
    </View>
  );

  const renderWillContribute = () => (
    <View style={styles.stepContent}>
      <Text style={styles.stepTitle}>Will You Contribute?</Text>
      <Text style={styles.stepSubtitle}>As an agent, you can choose to only manage this group or participate as a member.</Text>
      
      <View style={{ gap: 12, marginBottom: spacing.xl }}>
        {[
          { key: true, label: "Yes, I will contribute", desc: "I want to be a member and contribute." },
          { key: false, label: "No, I am only managing", desc: "I will not be a member of this Iddir." },
        ].map((opt) => {
          const isActive = willContribute === opt.key;
          return (
            <TouchableOpacity key={opt.key ? "yes" : "no"} style={[{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              padding: 16,
              borderRadius: 16,
              borderWidth: 2,
              borderColor: "#F3F4F6",
              backgroundColor: "#FFFFFF",
            }, isActive && {
              borderColor: colors.primary,
              backgroundColor: "#F4F8FF",
            }]} onPress={() => setWillContribute(opt.key)}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 16, fontWeight: "700", color: "#111827", marginBottom: 4 }}>{opt.label}</Text>
                <Text style={{ fontSize: 13, color: "#6B7280" }}>{opt.desc}</Text>
              </View>
              <View style={[{
                width: 24,
                height: 24,
                borderRadius: 12,
                borderWidth: 2,
                borderColor: "#D1D5DB",
                alignItems: "center",
                justifyContent: "center",
              }, isActive && { borderColor: colors.primary }]}>
                {isActive && <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: colors.primary }} />}
              </View>
            </TouchableOpacity>
          );
        })}
      </View>

      <TouchableOpacity
        style={styles.primaryBtn}
        onPress={goNext}
      >
        <Text style={styles.primaryBtnText}>Review Details</Text>
      </TouchableOpacity>
    </View>
  );

  const renderStep3 = () => (
    <View style={styles.stepContent}>
      <Text style={styles.stepTitle}>Review & Confirm</Text>
      <Text style={styles.stepSubtitle}>Please check the details before creating</Text>

      <View style={styles.summaryBox}>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Group Name</Text>
          <Text style={styles.summaryValue}>{name}</Text>
        </View>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Description</Text>
          <Text style={styles.summaryValue}>{description || "—"}</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Contribution</Text>
          <Text style={styles.summaryValue}>
            ETB {premiumETB} / {frequency.toLowerCase()}
          </Text>
        </View>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Benefit Payout</Text>
          <Text style={styles.summaryValue}>ETB {benefitETB}</Text>
        </View>
      </View>

      <TouchableOpacity
        style={[styles.primaryBtn, isPending && styles.btnDisabled]}
        onPress={handleSubmit}
        disabled={isPending}
      >
        {isPending ? (
          <ActivityIndicator color="#FFF" />
        ) : (
          <Text style={styles.primaryBtnText}>Create Group</Text>
        )}
      </TouchableOpacity>
    </View>
  );

  const renderSuccess = () => (
    <View style={styles.successContent}>
      <HugeiconsIcon icon={CheckmarkCircle02Icon} size={80} color={colors.success} />
      <Text style={styles.successTitle}>Group Created!</Text>
      <Text style={styles.successText}>
        {name} has been successfully created and is ready to invite members.
      </Text>
      
      <View style={styles.idBox}>
        <Text style={styles.idLabel}>Group ID</Text>
        <Text style={styles.idValue}>{groupId}</Text>
      </View>

      <TouchableOpacity style={[styles.primaryBtn, { width: "100%" }]} onPress={() => onDone(groupId)}>
        <Text style={styles.primaryBtnText}>Done</Text>
      </TouchableOpacity>
    </View>
  );

  if (step === successStepNum) {
    return renderSuccess();
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={step === 1 ? onDone : goBack}>
          <HugeiconsIcon icon={ArrowLeft01Icon} size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Create New Iddir</Text>
        <View style={{ width: 40 }} />
      </View>

      {renderStepIndicator()}

      <ScrollView contentContainerStyle={styles.scrollContainer} keyboardShouldPersistTaps="handled">
        {step === 1 && renderStep1()}
        {step === 2 && renderStep2()}
        {step === willContributeStepNum && renderWillContribute()}
        {step === reviewStepNum && renderStep3()}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#FFF",
    justifyContent: "center",
    alignItems: "center",
    ...shadow.sm,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.textPrimary,
  },
  stepIndicator: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginVertical: spacing.md,
    paddingHorizontal: spacing.xl,
  },
  stepDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#CBD5E1",
  },
  stepDotActive: {
    backgroundColor: colors.primary,
  },
  stepLine: {
    flex: 1,
    height: 2,
    backgroundColor: "#CBD5E1",
    marginHorizontal: 8,
  },
  stepLineActive: {
    backgroundColor: colors.primary,
  },
  scrollContainer: {
    padding: spacing.md,
    paddingBottom: 40,
  },
  stepContent: {
    backgroundColor: "#FFF",
    borderRadius: radius.lg,
    padding: spacing.xl,
    ...shadow.sm,
  },
  stepTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: colors.textPrimary,
    marginBottom: 4,
  },
  stepSubtitle: {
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
    marginBottom: spacing.xs,
  },
  input: {
    backgroundColor: "#F8FAFC",
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    paddingHorizontal: spacing.md,
    height: 52,
    fontSize: 15,
    color: colors.textPrimary,
  },
  textArea: {
    height: 100,
    paddingTop: spacing.md,
    textAlignVertical: "top",
  },
  charCount: {
    fontSize: 12,
    color: colors.textTertiary,
    alignSelf: "flex-end",
    marginTop: 4,
  },
  segmentRow: {
    flexDirection: "row",
    backgroundColor: "#F8FAFC",
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    overflow: "hidden",
  },
  segment: {
    flex: 1,
    paddingVertical: 14,
    alignItems: "center",
  },
  segmentActive: {
    backgroundColor: colors.primary,
  },
  segmentLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.textSecondary,
  },
  segmentLabelActive: {
    color: "#FFF",
  },
  infoBox: {
    flexDirection: "row",
    backgroundColor: "#EFF6FF",
    padding: spacing.md,
    borderRadius: radius.md,
    marginBottom: spacing.xl,
    gap: 12,
    alignItems: "center",
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    color: "#1E3A8A",
    lineHeight: 18,
  },
  primaryBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    height: 56,
    justifyContent: "center",
    alignItems: "center",
    marginTop: spacing.md,
    ...shadow.sm,
  },
  btnDisabled: {
    opacity: 0.5,
  },
  primaryBtnText: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "700",
  },
  summaryBox: {
    backgroundColor: "#F8FAFC",
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.xl,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    gap: spacing.md,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  summaryLabel: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  summaryValue: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.textPrimary,
  },
  divider: {
    height: 1,
    backgroundColor: "#E2E8F0",
  },
  successContent: {
    flex: 1,
    backgroundColor: "#FFF",
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.xl,
  },
  successTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: colors.textPrimary,
    marginTop: spacing.lg,
    marginBottom: spacing.xs,
  },
  successText: {
    fontSize: 15,
    color: colors.textSecondary,
    textAlign: "center",
    lineHeight: 22,
    marginBottom: spacing.xl,
  },
  idBox: {
    backgroundColor: "#F8FAFC",
    padding: spacing.md,
    borderRadius: radius.md,
    width: "100%",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    marginBottom: spacing.xxl,
  },
  idLabel: {
    fontSize: 13,
    color: colors.textSecondary,
    marginBottom: 4,
  },
  idValue: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.textPrimary,
  },
});
