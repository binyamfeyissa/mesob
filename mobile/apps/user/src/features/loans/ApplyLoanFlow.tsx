import React, { useState } from "react";
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  TextInput, 
  ActivityIndicator, 
  ScrollView, 
  Keyboard, 
  TouchableWithoutFeedback, 
  KeyboardAvoidingView, 
  Platform 
} from "react-native";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { apiFetch } from "@mesob/api/client";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { 
  ArrowLeft01Icon, 
  Briefcase02Icon, 
  UserCircleIcon, 
  Alert01Icon, 
  BookOpen01Icon, 
  CheckmarkCircle02Icon 
} from "@hugeicons/core-free-icons";
import { generateCaptureKey } from "../../../../../src/sync/idempotency";
import { colors, spacing, radius, typography, shadow } from "../../../../../src/theme/tokens";

interface ApplyLoanData {
  amount_minor: number;
  term_days: number;
  purpose: string;
}

interface EligibilityResponse {
  data: {
    eligible: boolean;
    tier: string;
    score: number;
    ceiling_minor: number;
  };
}

const PURPOSES = [
  { id: "Business", title: "Business", icon: Briefcase02Icon, desc: "Inventory, equipment, etc." },
  { id: "Personal", title: "Personal", icon: UserCircleIcon, desc: "Daily expenses, travel, etc." },
  { id: "Emergency", title: "Emergency", icon: Alert01Icon, desc: "Medical, urgent repairs." },
  { id: "Education", title: "Education", icon: BookOpen01Icon, desc: "Tuition, supplies, etc." },
];

export function ApplyLoanFlow({ onCancel, onComplete }: { onCancel: () => void, onComplete: () => void }) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [purpose, setPurpose] = useState<string>("");
  const [amountStr, setAmountStr] = useState<string>("");
  const [duration, setDuration] = useState<number>(30); // Default 30 days

  const queryClient = useQueryClient();
  const { data: eligData, isLoading: eligLoading } = useQuery({ 
    queryKey: ["loan-eligibility"], 
    queryFn: () => apiFetch<EligibilityResponse>("/loans/eligibility")
  });

  const applyMutation = useMutation({
    mutationFn: (data: ApplyLoanData) =>
      apiFetch("/loans/apply", {
        method: "POST",
        headers: {
          "Idempotency-Key": `apply-${generateCaptureKey()}`,
        },
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["loans"] });
      setStep(4);
    },
    onError: (err: any) => {
      alert("Failed to apply for loan: " + err.message);
    },
  });

  const ceiling = (eligData?.data?.ceiling_minor ?? 0) / 100;
  const amount = parseInt(amountStr) || 0;
  const fee = amount * 0.05; // 5% fee
  const totalRepayment = amount + fee;

  const handleNextAmount = () => {
    Keyboard.dismiss();
    if (amount <= 0) return alert("Please enter a valid amount.");
    if (amount > ceiling) return alert(`Maximum allowed is ${ceiling.toLocaleString()}`);
    setStep(3);
  };

  const handleConfirm = () => {
    applyMutation.mutate({
      amount_minor: amount * 100,
      term_days: duration,
      purpose,
    });
  };

  if (eligLoading) return <ActivityIndicator style={{flex:1}} color={colors.primary} size="large" />;

  const Header = ({ title }: { title: string }) => (
    <View style={styles.header}>
      <TouchableOpacity onPress={() => step > 1 ? setStep((step - 1) as any) : onCancel()} style={styles.backBtn}>
        <HugeiconsIcon icon={ArrowLeft01Icon} size={24} color={colors.textPrimary} />
      </TouchableOpacity>
      <Text style={styles.headerTitle}>{title}</Text>
      <View style={{ width: 40 }} />
    </View>
  );

  if (step === 1) {
    return (
      <View style={styles.container}>
        <Header title="Apply for Loan" />
        <Text style={styles.questionTitle}>What is the purpose of your loan?</Text>
        <ScrollView style={styles.content}>
          {PURPOSES.map((p) => {
            const isSelected = purpose === p.id;
            return (
              <TouchableOpacity 
                key={p.id} 
                style={[styles.purposeCard, isSelected && styles.purposeCardSelected]} 
                onPress={() => setPurpose(p.id)}
              >
                <View style={[styles.iconBox, isSelected && styles.iconBoxSelected]}>
                  <HugeiconsIcon icon={p.icon} size={24} color={isSelected ? colors.primary : colors.textSecondary} />
                </View>
                <View style={styles.purposeTextContainer}>
                  <Text style={[styles.purposeTitle, isSelected && { color: colors.primary }]}>{p.title}</Text>
                  <Text style={styles.purposeDesc}>{p.desc}</Text>
                </View>
                <View style={[styles.radio, isSelected && styles.radioSelected]}>
                  {isSelected && <View style={styles.radioInner} />}
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
        <View style={styles.footer}>
          <TouchableOpacity 
            style={[styles.primaryBtn, !purpose && styles.btnDisabled]} 
            disabled={!purpose} 
            onPress={() => setStep(2)}
          >
            <Text style={styles.primaryBtnText}>Continue</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  if (step === 2) {
    return (
      <KeyboardAvoidingView 
        style={{ flex: 1 }} 
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.container}>
          <Header title="Loan Amount" />
          <ScrollView 
            style={styles.content} 
            contentContainerStyle={{ flexGrow: 1 }}
            keyboardShouldPersistTaps="handled" 
            keyboardDismissMode="interactive"
            showsVerticalScrollIndicator={false}
          >
            <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
              <View style={{ flex: 1 }}>
                <Text style={styles.questionTitle}>How much do you need?</Text>
                <Text style={styles.subText}>You can borrow up to ETB {ceiling.toLocaleString()}</Text>
                
                <View style={styles.inputContainer}>
                  <Text style={styles.currencyPrefix}>ETB</Text>
                  <TextInput
                    style={styles.amountInput}
                    keyboardType="numeric"
                    returnKeyType="done"
                    onSubmitEditing={Keyboard.dismiss}
                    value={amountStr}
                    onChangeText={setAmountStr}
                    placeholder="0.00"
                    placeholderTextColor={colors.textTertiary}
                    autoFocus
                  />
                </View>
                
                <Text style={styles.durationTitle}>Duration</Text>
                <View style={styles.durationRow}>
                  {[15, 30, 60].map(d => (
                    <TouchableOpacity 
                      key={d} 
                      style={[styles.durationChip, duration === d && styles.durationChipSelected]} 
                      onPress={() => {
                        Keyboard.dismiss();
                        setDuration(d);
                      }}
                    >
                      <Text style={[styles.durationText, duration === d && styles.durationTextSelected]}>{d} Days</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </TouchableWithoutFeedback>
          </ScrollView>
          <View style={styles.footer}>
            <TouchableOpacity 
              style={[styles.primaryBtn, (!amountStr || amount <= 0) && styles.btnDisabled]} 
              disabled={!amountStr || amount <= 0} 
              onPress={handleNextAmount}
            >
              <Text style={styles.primaryBtnText}>Continue</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    );
  }

  if (step === 3) {
    return (
      <View style={styles.container}>
        <Header title="Review & Confirm" />
        <View style={styles.content}>
          <Text style={styles.questionTitle}>Confirm Loan Details</Text>
          
          <View style={styles.reviewCard}>
            <View style={styles.reviewRow}>
              <Text style={styles.reviewLabel}>Loan Amount</Text>
              <Text style={styles.reviewValue}>ETB {amount.toLocaleString(undefined, {minimumFractionDigits: 2})}</Text>
            </View>
            <View style={styles.reviewRow}>
              <Text style={styles.reviewLabel}>Duration</Text>
              <Text style={styles.reviewValue}>{duration} Days</Text>
            </View>
            <View style={styles.reviewRow}>
              <Text style={styles.reviewLabel}>Purpose</Text>
              <Text style={styles.reviewValue}>{purpose}</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.reviewRow}>
              <Text style={styles.reviewLabel}>Interest Fee (5%)</Text>
              <Text style={styles.reviewValue}>ETB {fee.toLocaleString(undefined, {minimumFractionDigits: 2})}</Text>
            </View>
            <View style={styles.reviewRowBold}>
              <Text style={styles.reviewLabelBold}>Total Repayment</Text>
              <Text style={styles.reviewValueBold}>ETB {totalRepayment.toLocaleString(undefined, {minimumFractionDigits: 2})}</Text>
            </View>
          </View>
          
          <Text style={styles.disclaimer}>
            By confirming, you agree to the Mesob Wallet terms and conditions regarding loan repayments.
          </Text>
        </View>
        <View style={styles.footer}>
          <TouchableOpacity 
            style={styles.primaryBtn} 
            onPress={handleConfirm}
            disabled={applyMutation.isPending}
          >
            {applyMutation.isPending ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.primaryBtnText}>Confirm & Apply</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.successContent}>
        <HugeiconsIcon icon={CheckmarkCircle02Icon} size={80} color={colors.success} />
        <Text style={styles.successTitle}>Loan Approved!</Text>
        <Text style={styles.successDesc}>
          Your loan of ETB {amount.toLocaleString()} has been approved and added to your wallet balance.
        </Text>
      </View>
      <View style={styles.footer}>
        <TouchableOpacity style={styles.primaryBtn} onPress={onComplete}>
          <Text style={styles.primaryBtnText}>Go to Dashboard</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16 },
  backBtn: { width: 40, height: 40, justifyContent: "center" },
  headerTitle: { ...typography.bodyBold, fontSize: 18 },
  content: { flex: 1, padding: 16 },
  questionTitle: { ...typography.heading, fontSize: 24, marginBottom: 24 },
  subText: { fontSize: 14, color: colors.textSecondary, marginTop: -16, marginBottom: 24 },
  purposeCard: { flexDirection: "row", alignItems: "center", padding: 16, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, marginBottom: 16 },
  purposeCardSelected: { borderColor: colors.primary, backgroundColor: colors.primaryLight },
  iconBox: { width: 48, height: 48, borderRadius: 24, backgroundColor: "#F3F4F6", alignItems: "center", justifyContent: "center" },
  iconBoxSelected: { backgroundColor: "#FFF" },
  purposeTextContainer: { flex: 1, marginLeft: 16 },
  purposeTitle: { fontSize: 16, fontWeight: "600", color: colors.textPrimary },
  purposeDesc: { fontSize: 13, color: colors.textSecondary, marginTop: 4 },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
  radioSelected: { borderColor: colors.primary },
  radioInner: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.primary },
  inputContainer: { flexDirection: "row", alignItems: "center", borderBottomWidth: 2, borderBottomColor: colors.primary, paddingBottom: 8, marginBottom: 32 },
  currencyPrefix: { fontSize: 24, fontWeight: "600", color: colors.textPrimary, marginRight: 8 },
  amountInput: { flex: 1, fontSize: 32, fontWeight: "700", color: colors.textPrimary },
  durationTitle: { fontSize: 16, fontWeight: "600", color: colors.textPrimary, marginBottom: 12 },
  durationRow: { flexDirection: "row", gap: 12 },
  durationChip: { flex: 1, paddingVertical: 12, alignItems: "center", borderWidth: 1, borderColor: colors.border, borderRadius: radius.md },
  durationChipSelected: { borderColor: colors.primary, backgroundColor: colors.primaryLight },
  durationText: { fontSize: 14, fontWeight: "600", color: colors.textPrimary },
  durationTextSelected: { color: colors.primary },
  reviewCard: { backgroundColor: "#F9FAFB", borderRadius: radius.lg, padding: 16, marginBottom: 24 },
  reviewRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 12 },
  reviewLabel: { fontSize: 14, color: colors.textSecondary },
  reviewValue: { fontSize: 14, fontWeight: "600", color: colors.textPrimary },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 12 },
  reviewRowBold: { flexDirection: "row", justifyContent: "space-between", marginTop: 8 },
  reviewLabelBold: { fontSize: 16, fontWeight: "700", color: colors.textPrimary },
  reviewValueBold: { fontSize: 16, fontWeight: "700", color: colors.primary },
  disclaimer: { fontSize: 13, color: colors.textSecondary, textAlign: "center", paddingHorizontal: 16 },
  successContent: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32 },
  successTitle: { fontSize: 28, fontWeight: "800", color: colors.textPrimary, marginTop: 24, marginBottom: 12 },
  successDesc: { fontSize: 15, color: colors.textSecondary, textAlign: "center", lineHeight: 22 },
  footer: { padding: 16, paddingBottom: 32 },
  primaryBtn: { backgroundColor: colors.primary, paddingVertical: 16, borderRadius: radius.lg, alignItems: "center" },
  btnDisabled: { opacity: 0.5 },
  primaryBtnText: { color: "#FFF", fontSize: 16, fontWeight: "700" },
});
