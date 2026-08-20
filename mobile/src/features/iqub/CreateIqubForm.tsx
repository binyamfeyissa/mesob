import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  ScrollView,
  Dimensions,
} from "react-native";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "../../api/client";
import { useAuthStore } from "../../lib/authStore";
import { colors, spacing, radius, shadow } from "../../theme/tokens";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";

const PRIMARY = "#173B8F";
const SCREEN_WIDTH = Dimensions.get("window").width;

interface CreateIqubPayload {
  name: string;
  cycle_minor: number;
  frequency: "MINUTE" | "WEEKLY" | "BIWEEKLY" | "MONTHLY";
  member_limit: number;
  payout_order: "SEQUENTIAL" | "RANDOM";
  will_contribute?: boolean;
}

async function createIqubGroup(payload: CreateIqubPayload): Promise<unknown> {
  return apiFetch("/iqub/groups", { method: "POST", body: JSON.stringify(payload) });
}

interface Props {
  onDone: (groupId?: string) => void;
}

export function CreateIqubForm({ onDone }: Props) {
  const [step, setStep] = useState(1);
  const isAgent = useAuthStore((s) => s.user?.role === "AGENT");
  const TOTAL_STEPS = isAgent ? 7 : 6;
  const reviewStepNum = TOTAL_STEPS;
  const willContributeStepNum = isAgent ? 6 : -1;

  // Form State
  const [name, setName] = useState("");
  const [memberLimit, setMemberLimit] = useState("");
  const [amountETB, setAmountETB] = useState("");
  const [frequency, setFrequency] = useState<CreateIqubPayload["frequency"]>("MONTHLY");
  const [payoutOrder, setPayoutOrder] = useState<CreateIqubPayload["payout_order"]>("SEQUENTIAL");
  const [willContribute, setWillContribute] = useState(true);

  const queryClient = useQueryClient();

  const { mutate, isPending } = useMutation({
    mutationFn: createIqubGroup,
    onSuccess: (res: any) => {
      queryClient.invalidateQueries({ queryKey: ["iqub-groups"] });
      const groupId = res?.data?.group_id || res?.group_id;
      Alert.alert("Success", `"${name}" Iqub created successfully!`, [
        { text: "Done", onPress: () => onDone(groupId) },
      ]);
    },
    onError: (e: any) => {
      Alert.alert("Failed", e?.message ?? "Could not create Iqub group.");
    },
  });

  const handleNext = () => {
    if (step === 1) {
      if (!name.trim()) return Alert.alert("Required", "Please enter a group name.");
    } else if (step === 2) {
      const limit = parseInt(memberLimit, 10);
      if (isNaN(limit) || limit < 2) return Alert.alert("Required", "At least 2 members are required.");
    } else if (step === 3) {
      const amount = parseFloat(amountETB.replace(/,/g, ""));
      if (isNaN(amount) || amount <= 0) return Alert.alert("Required", "Please enter a valid amount.");
    }
    
    if (step < TOTAL_STEPS) {
      setStep(step + 1);
    } else {
      // Submit
      const amountCents = Math.round(parseFloat(amountETB.replace(/,/g, "")) * 100);
      const members = parseInt(memberLimit, 10);
      mutate({ name: name.trim(), cycle_minor: amountCents, frequency, member_limit: members, payout_order: payoutOrder, will_contribute: willContribute });
    }
  };

  const handleBack = () => {
    if (step > 1) setStep(step - 1);
    else onDone();
  };

  const renderStepIndicator = () => (
    <View style={styles.header}>
      <TouchableOpacity onPress={handleBack} style={styles.backBtn}>
        <HugeiconsIcon icon={ArrowLeft01Icon} size={24} color="#111827" />
      </TouchableOpacity>
      <View style={styles.dotsContainer}>
        {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
          <React.Fragment key={i}>
            <View style={[styles.dot, i + 1 <= step && styles.dotActive]} />
            {i < TOTAL_STEPS - 1 && <View style={[styles.line, i + 1 < step && styles.lineActive]} />}
          </React.Fragment>
        ))}
      </View>
      <Text style={styles.stepText}>Step {step} of {TOTAL_STEPS}</Text>
    </View>
  );

  const renderStepContent = () => {
    switch (step) {
      case 1:
        return (
          <View style={styles.stepContainer}>
            <Text style={styles.stepTitle}>Create Your Iqub</Text>
            <Text style={styles.stepSubtitle}>Let's set up your rotating savings group together.</Text>
            
            <View style={styles.field}>
              <Text style={styles.label}>Iqub Name</Text>
              <TextInput
                style={styles.input}
                value={name}
                onChangeText={setName}
                placeholder="e.g. Family Support Iqub"
                placeholderTextColor={colors.textTertiary}
              />
            </View>
          </View>
        );
      case 2:
        return (
          <View style={styles.stepContainer}>
            <Text style={styles.stepTitle}>Group Size</Text>
            <Text style={styles.stepSubtitle}>Set the maximum number of members for this Iqub.</Text>
            
            <View style={styles.field}>
              <Text style={styles.label}>Max Members (Minimum 2)</Text>
              <TextInput
                style={styles.input}
                value={memberLimit}
                onChangeText={setMemberLimit}
                placeholder="e.g. 10"
                keyboardType="number-pad"
                placeholderTextColor={colors.textTertiary}
              />
            </View>
          </View>
        );
      case 3:
        return (
          <View style={styles.stepContainer}>
            <Text style={styles.stepTitle}>Contribution Amount</Text>
            <Text style={styles.stepSubtitle}>Set how much each member will contribute per cycle.</Text>
            
            <View style={styles.bigAmountContainer}>
              <Text style={styles.bigAmountLabel}>Each member contributes</Text>
              <View style={styles.bigAmountRow}>
                <Text style={styles.currencySymbol}>ETB</Text>
                <TextInput
                  style={styles.bigAmountInput}
                  value={amountETB}
                  onChangeText={setAmountETB}
                  placeholder="2,000"
                  keyboardType="decimal-pad"
                  placeholderTextColor={colors.textTertiary}
                />
              </View>
            </View>
          </View>
        );
      case 4:
        return (
          <View style={styles.stepContainer}>
            <Text style={styles.stepTitle}>How Often?</Text>
            <Text style={styles.stepSubtitle}>Choose how frequently the Iqub will rotate.</Text>
            
            <View style={styles.radioGroup}>
              {[
                { key: "MINUTE", label: "1 Minute", desc: "For testing" },
                { key: "WEEKLY", label: "Weekly", desc: "Every week" },
                { key: "BIWEEKLY", label: "Bi-Weekly", desc: "Every 2 weeks" },
                { key: "MONTHLY", label: "Monthly", desc: "Every month" },
              ].map((opt) => {
                const isActive = frequency === opt.key;
                return (
                  <TouchableOpacity key={opt.key} style={[styles.radioCard, isActive && styles.radioCardActive]} onPress={() => setFrequency(opt.key as any)}>
                    <View style={styles.radioInfo}>
                      <Text style={styles.radioLabel}>{opt.label}</Text>
                      <Text style={styles.radioDesc}>{opt.desc}</Text>
                    </View>
                    <View style={[styles.radioDotOuter, isActive && styles.radioDotOuterActive]}>
                      {isActive && <View style={styles.radioDotInner} />}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        );
      case 5:
        return (
          <View style={styles.stepContainer}>
            <Text style={styles.stepTitle}>Payout Order</Text>
            <Text style={styles.stepSubtitle}>Set how members will receive the payout.</Text>
            
            <View style={styles.radioGroup}>
              {[
                { key: "SEQUENTIAL", label: "Sequential", desc: "Members are paid in a fixed order." },
                { key: "RANDOM", label: "Random Order", desc: "Rotate randomly each cycle." },
              ].map((opt) => {
                const isActive = payoutOrder === opt.key;
                return (
                  <TouchableOpacity key={opt.key} style={[styles.radioCard, isActive && styles.radioCardActive]} onPress={() => setPayoutOrder(opt.key as any)}>
                    <View style={styles.radioInfo}>
                      <Text style={styles.radioLabel}>{opt.label}</Text>
                      <Text style={styles.radioDesc}>{opt.desc}</Text>
                    </View>
                    <View style={[styles.radioDotOuter, isActive && styles.radioDotOuterActive]}>
                      {isActive && <View style={styles.radioDotInner} />}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        );
      case willContributeStepNum:
        return (
          <View style={styles.stepContainer}>
            <Text style={styles.stepTitle}>Will You Contribute?</Text>
            <Text style={styles.stepSubtitle}>As an agent, you can choose to only manage this group or participate as a member.</Text>
            
            <View style={styles.radioGroup}>
              {[
                { key: true, label: "Yes, I will contribute", desc: "I want to be a member and contribute." },
                { key: false, label: "No, I am only managing", desc: "I will not be a member of this Iqub." },
              ].map((opt) => {
                const isActive = willContribute === opt.key;
                return (
                  <TouchableOpacity key={opt.key ? "yes" : "no"} style={[styles.radioCard, isActive && styles.radioCardActive]} onPress={() => setWillContribute(opt.key)}>
                    <View style={styles.radioInfo}>
                      <Text style={styles.radioLabel}>{opt.label}</Text>
                      <Text style={styles.radioDesc}>{opt.desc}</Text>
                    </View>
                    <View style={[styles.radioDotOuter, isActive && styles.radioDotOuterActive]}>
                      {isActive && <View style={styles.radioDotInner} />}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        );
      case reviewStepNum:
        const pool = (parseFloat(amountETB.replace(/,/g, "") || "0") * parseInt(memberLimit || "0", 10)).toLocaleString();
        const amt = parseFloat(amountETB.replace(/,/g, "") || "0").toLocaleString();
        
        return (
          <View style={styles.stepContainer}>
            <Text style={styles.stepTitle}>Review & Confirm</Text>
            <Text style={styles.stepSubtitle}>Please review your Iqub details before creating.</Text>
            
            <View style={styles.summaryCard}>
              <View style={styles.summaryHeader}>
                <View style={styles.summaryIcon}><Text style={styles.summaryIconText}>{name.charAt(0) || "I"}</Text></View>
                <View style={styles.summaryTitleCol}>
                  <Text style={styles.summaryName}>{name}</Text>
                  <View style={styles.summaryBadge}><Text style={styles.summaryBadgeText}>Open</Text></View>
                </View>
              </View>
              
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Members</Text>
                <Text style={styles.summaryValue}>{memberLimit}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Contribution</Text>
                <Text style={styles.summaryValue}>ETB {amt}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Total Pool</Text>
                <Text style={styles.summaryValue}>ETB {pool}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Frequency</Text>
                <Text style={styles.summaryValue}>{frequency.charAt(0) + frequency.slice(1).toLowerCase()}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Payout Order</Text>
                <Text style={styles.summaryValue}>{payoutOrder.charAt(0) + payoutOrder.slice(1).toLowerCase()}</Text>
              </View>
            </View>
          </View>
        );
      default:
        return null;
    }
  };

  return (
    <View style={styles.container}>
      {renderStepIndicator()}
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        {renderStepContent()}
      </ScrollView>
      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.primaryBtn, isPending && { opacity: 0.7 }]}
          onPress={handleNext}
          disabled={isPending}
        >
          {isPending ? (
            <ActivityIndicator color="#FFF" size="small" />
          ) : (
            <Text style={styles.primaryBtnText}>
              {step === TOTAL_STEPS ? "Create Iqub" : "Continue"}
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  backBtn: {
    marginRight: 16,
  },
  dotsContainer: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#E5E7EB",
  },
  dotActive: {
    backgroundColor: PRIMARY,
  },
  line: {
    flex: 1,
    height: 2,
    backgroundColor: "#E5E7EB",
    marginHorizontal: 4,
  },
  lineActive: {
    backgroundColor: PRIMARY,
  },
  stepText: {
    fontSize: 12,
    color: "#6B7280",
    marginLeft: 16,
    fontWeight: "500",
  },
  scrollContent: {
    padding: 24,
    paddingBottom: 120,
  },
  stepContainer: {
    flex: 1,
  },
  stepTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 8,
  },
  stepSubtitle: {
    fontSize: 15,
    color: "#6B7280",
    marginBottom: 32,
    lineHeight: 22,
  },
  field: {
    marginBottom: 24,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 8,
  },
  input: {
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    paddingHorizontal: 16,
    height: 52,
    fontSize: 16,
    color: "#111827",
  },
  bigAmountContainer: {
    backgroundColor: "#F4F8FF",
    borderRadius: 16,
    padding: 24,
    alignItems: "center",
    marginBottom: 32,
  },
  bigAmountLabel: {
    fontSize: 14,
    color: "#6B7280",
    marginBottom: 16,
  },
  bigAmountRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  currencySymbol: {
    fontSize: 24,
    fontWeight: "700",
    color: "#111827",
    marginRight: 8,
  },
  bigAmountInput: {
    fontSize: 40,
    fontWeight: "800",
    color: "#1B4FDE",
    minWidth: 150,
  },
  radioGroup: {
    gap: 12,
  },
  radioCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: "#F3F4F6",
    backgroundColor: "#FFFFFF",
  },
  radioCardActive: {
    borderColor: PRIMARY,
    backgroundColor: "#F4F8FF",
  },
  radioInfo: {
    flex: 1,
  },
  radioLabel: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 4,
  },
  radioDesc: {
    fontSize: 13,
    color: "#6B7280",
  },
  radioDotOuter: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#D1D5DB",
    alignItems: "center",
    justifyContent: "center",
  },
  radioDotOuterActive: {
    borderColor: PRIMARY,
  },
  radioDotInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: PRIMARY,
  },
  summaryCard: {
    backgroundColor: "#F9FAFB",
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: "#F3F4F6",
  },
  summaryHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 24,
  },
  summaryIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#1B4FDE",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16,
  },
  summaryIconText: {
    color: "#FFF",
    fontSize: 20,
    fontWeight: "800",
  },
  summaryTitleCol: {
    flex: 1,
  },
  summaryName: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 4,
  },
  summaryBadge: {
    backgroundColor: "#E5E7EB",
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  summaryBadgeText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#4B5563",
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  summaryLabel: {
    fontSize: 14,
    color: "#6B7280",
    fontWeight: "500",
  },
  summaryValue: {
    fontSize: 14,
    color: "#111827",
    fontWeight: "700",
  },
  footer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 40,
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
  },
  primaryBtn: {
    backgroundColor: PRIMARY,
    borderRadius: 16,
    height: 56,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
});
