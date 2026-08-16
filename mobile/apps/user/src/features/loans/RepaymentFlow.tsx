import React, { useState } from "react";
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  TextInput, 
  ActivityIndicator, 
  KeyboardAvoidingView, 
  Platform, 
  Keyboard, 
  TouchableWithoutFeedback, 
  ScrollView 
} from "react-native";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@mesob/api/client";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { ArrowLeft01Icon, CheckmarkCircle02Icon } from "@hugeicons/core-free-icons";
import { verifyPin } from "../../../../../src/utils/pin";
import { generateCaptureKey } from "../../../../../src/sync/idempotency";
import { colors, spacing, radius, typography } from "../../../../../src/theme/tokens";

export function RepaymentFlow({ loanId, outstandingMinor, onCancel, onComplete }: { loanId: string, outstandingMinor: number, onCancel: () => void, onComplete: () => void }) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [amountStr, setAmountStr] = useState<string>("");
  const [pin, setPin] = useState<string>("");

  const queryClient = useQueryClient();
  const repayMutation = useMutation({
    mutationFn: (amountMinor: number) =>
      apiFetch(`/loans/${loanId}/repay`, {
        method: "POST",
        headers: {
          "Idempotency-Key": `repay-${generateCaptureKey()}`,
        },
        body: JSON.stringify({ amount_minor: amountMinor }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["loans"] });
      setStep(4);
    },
    onError: (err: any) => {
      alert("Failed to process repayment: " + err.message);
    },
  });

  const amount = parseInt(amountStr) || 0;
  const outstanding = outstandingMinor / 100;

  const handleNextAmount = () => {
    Keyboard.dismiss();
    if (amount <= 0) return alert("Please enter a valid amount.");
    if (amount > outstanding) return alert(`Maximum you can repay is ETB ${outstanding.toLocaleString()}`);
    setStep(2);
  };

  const handleConfirm = () => {
    setStep(3); // Go to PIN
  };

  const handleSubmitPin = async () => {
    Keyboard.dismiss();
    if (pin.length < 6) {
      alert("Please enter your 6-digit PIN.");
      return;
    }
    const pinOk = await verifyPin(pin);
    if (!pinOk) {
      alert("Incorrect PIN. Please check your PIN and try again.");
      return;
    }
    repayMutation.mutate(amount * 100);
  };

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
      <KeyboardAvoidingView 
        style={{ flex: 1 }} 
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.container}>
          <Header title="Repay Loan" />
          <ScrollView 
            style={styles.content} 
            contentContainerStyle={{ flexGrow: 1 }}
            keyboardShouldPersistTaps="handled" 
            keyboardDismissMode="interactive"
            showsVerticalScrollIndicator={false}
          >
            <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
              <View style={{ flex: 1 }}>
                <Text style={styles.questionTitle}>How much do you want to repay?</Text>
                <Text style={styles.subText}>Outstanding Balance: ETB {outstanding.toLocaleString(undefined, {minimumFractionDigits: 2})}</Text>
                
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

                <View style={styles.quickAmounts}>
                  {[outstanding * 0.25, outstanding * 0.5, outstanding].map((val, idx) => {
                    const rounded = Math.round(val);
                    if (rounded <= 0) return null;
                    return (
                      <TouchableOpacity 
                        key={idx} 
                        style={styles.quickAmountBtn} 
                        onPress={() => {
                          Keyboard.dismiss();
                          setAmountStr(rounded.toString());
                        }}
                      >
                        <Text style={styles.quickAmountText}>{idx === 2 ? "Full" : `ETB ${rounded}`}</Text>
                      </TouchableOpacity>
                    )
                  })}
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

  if (step === 2) {
    return (
      <View style={styles.container}>
        <Header title="Review Repayment" />
        <View style={styles.content}>
          <View style={styles.reviewCard}>
            <View style={styles.reviewRow}>
              <Text style={styles.reviewLabel}>Payment Amount</Text>
              <Text style={styles.reviewValueBold}>ETB {amount.toLocaleString(undefined, {minimumFractionDigits: 2})}</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.reviewRow}>
              <Text style={styles.reviewLabel}>Remaining Balance</Text>
              <Text style={styles.reviewValue}>ETB {(outstanding - amount).toLocaleString(undefined, {minimumFractionDigits: 2})}</Text>
            </View>
            <View style={styles.reviewRow}>
              <Text style={styles.reviewLabel}>Payment Method</Text>
              <Text style={styles.reviewValue}>Wallet Balance</Text>
            </View>
          </View>
        </View>
        <View style={styles.footer}>
          <TouchableOpacity style={styles.primaryBtn} onPress={handleConfirm}>
            <Text style={styles.primaryBtnText}>Confirm Repayment</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  if (step === 3) {
    return (
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <View style={styles.container}>
            <Header title="Enter PIN" />
            <ScrollView 
              style={styles.content} 
              contentContainerStyle={{ flexGrow: 1 }}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="interactive"
            >
              <Text style={styles.questionTitle}>Confirm with PIN</Text>
              <Text style={styles.subText}>Enter your 6-digit security PIN to authorize this payment.</Text>
              
              <View style={styles.pinContainer}>
                <TextInput
                  style={styles.pinInput}
                  keyboardType="numeric"
                  secureTextEntry
                  maxLength={6}
                  value={pin}
                  onChangeText={setPin}
                  autoFocus
                />
              </View>
            </ScrollView>
            <View style={styles.footer}>
              <TouchableOpacity 
                style={[styles.primaryBtn, pin.length < 6 && styles.btnDisabled]} 
                disabled={pin.length < 6 || repayMutation.isPending} 
                onPress={handleSubmitPin}
              >
                {repayMutation.isPending ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.primaryBtnText}>Submit</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.successContent}>
        <HugeiconsIcon icon={CheckmarkCircle02Icon} size={80} color={colors.success} />
        <Text style={styles.successTitle}>Payment Successful!</Text>
        <Text style={styles.successDesc}>
          You have successfully repaid ETB {amount.toLocaleString()} towards your loan.
        </Text>
      </View>
      <View style={styles.footer}>
        <TouchableOpacity style={styles.primaryBtn} onPress={onComplete}>
          <Text style={styles.primaryBtnText}>Back to Loans</Text>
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
  questionTitle: { ...typography.heading, fontSize: 24, marginBottom: 8 },
  subText: { fontSize: 14, color: colors.textSecondary, marginBottom: 32 },
  inputContainer: { flexDirection: "row", alignItems: "center", borderBottomWidth: 2, borderBottomColor: colors.primary, paddingBottom: 8, marginBottom: 24 },
  currencyPrefix: { fontSize: 24, fontWeight: "600", color: colors.textPrimary, marginRight: 8 },
  amountInput: { flex: 1, fontSize: 32, fontWeight: "700", color: colors.textPrimary },
  quickAmounts: { flexDirection: "row", gap: 12 },
  quickAmountBtn: { paddingVertical: 8, paddingHorizontal: 16, backgroundColor: colors.primaryLight, borderRadius: radius.full },
  quickAmountText: { color: colors.primary, fontWeight: "600", fontSize: 14 },
  reviewCard: { backgroundColor: "#F9FAFB", borderRadius: radius.lg, padding: 16, marginBottom: 24 },
  reviewRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 12 },
  reviewLabel: { fontSize: 14, color: colors.textSecondary },
  reviewValue: { fontSize: 14, fontWeight: "600", color: colors.textPrimary },
  reviewValueBold: { fontSize: 18, fontWeight: "700", color: colors.primary },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 12 },
  pinContainer: { alignItems: "center", marginTop: 20 },
  pinInput: { fontSize: 32, letterSpacing: 10, borderBottomWidth: 2, borderBottomColor: colors.textPrimary, paddingBottom: 8, width: 260, textAlign: "center" },
  successContent: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32 },
  successTitle: { fontSize: 28, fontWeight: "800", color: colors.textPrimary, marginTop: 24, marginBottom: 12 },
  successDesc: { fontSize: 15, color: colors.textSecondary, textAlign: "center", lineHeight: 22 },
  footer: { padding: 16, paddingBottom: 32 },
  primaryBtn: { backgroundColor: colors.primary, paddingVertical: 16, borderRadius: radius.lg, alignItems: "center" },
  btnDisabled: { opacity: 0.5 },
  primaryBtnText: { color: "#FFF", fontSize: 16, fontWeight: "700" },
});
