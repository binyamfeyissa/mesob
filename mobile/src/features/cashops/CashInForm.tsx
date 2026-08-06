import { View, Text, TextInput, StyleSheet, Alert, Dimensions } from "react-native";
import { useState } from "react";
import { generateCaptureKey } from "../../sync/idempotency";
import { operationQueue } from "../../sync/queue";
import { apiFetch, getAccessToken } from "../../api/client";
import { colors, spacing, radius, typography } from "../../theme/tokens";
import { CustomNumpad } from "../../components/CustomNumpad";
import { SwipeToConfirm } from "../../components/SwipeToConfirm";

export function CashInForm() {
  const [msisdn, setMsisdn] = useState("");
  const [amountETB, setAmountETB] = useState("");
  const [loading, setLoading] = useState(false);

  const handleNumpadPress = (val: string) => {
    if (val === "." && amountETB.includes(".")) return;
    if (amountETB === "0" && val !== ".") {
      setAmountETB(val);
    } else {
      setAmountETB((prev) => prev + val);
    }
  };

  const handleBackspace = () => {
    setAmountETB((prev) => prev.slice(0, -1));
  };

  const handleSubmit = async () => {
    const amount = parseFloat(amountETB);
    if (!msisdn || isNaN(amount) || amount <= 0) {
      Alert.alert("Invalid input", "Enter a valid phone number and amount.");
      return;
    }
    setLoading(true);
    const captureKey = generateCaptureKey();
    const amountMinor = Math.round(amount * 100);

    try {
      if (getAccessToken()) {
        await apiFetch("/agent/cash-in", {
          method: "POST",
          headers: { "Idempotency-Key": captureKey },
          body: JSON.stringify({
            customer_msisdn: msisdn,
            amount_minor: amountMinor,
            idempotency_key: captureKey,
          }),
        });
        Alert.alert("Success", `Cash-in of ${amountETB} ETB for ${msisdn} completed.`);
      } else {
        operationQueue.enqueue({
          id: captureKey,
          type: "CASH_IN",
          payload: { customer_msisdn: msisdn, amount_minor: amountMinor },
          capturedAt: new Date().toISOString(),
        });
        Alert.alert("Saved Offline", `Cash-in for ${msisdn} saved. Sync when back online.`);
      }
      setMsisdn("");
      setAmountETB("");
    } catch (e: unknown) {
      operationQueue.enqueue({
        id: captureKey,
        type: "CASH_IN",
        payload: { customer_msisdn: msisdn, amount_minor: amountMinor },
        capturedAt: new Date().toISOString(),
      });
      Alert.alert("Saved Offline", `Couldn't reach server. Cash-in saved for sync.`);
      setMsisdn("");
      setAmountETB("");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.wrapper}>
      {/* Absolute Dark Header matching the app's aesthetic */}
      <View style={styles.absoluteHeader} />

      <View style={styles.header}>
        <Text style={styles.title}>Cash In</Text>
        <Text style={styles.subtitle}>Deposit cash to customer wallet</Text>
      </View>

      <View style={styles.content}>
        <View style={styles.inputCard}>
          <Text style={styles.label}>Customer Phone</Text>
          <View style={styles.inputWrapper}>
            <TextInput
              style={styles.input}
              value={msisdn}
              onChangeText={setMsisdn}
              keyboardType="phone-pad"
              placeholder="+2519XXXXXXXX"
              placeholderTextColor={colors.textTertiary}
              accessibilityLabel="Customer phone number"
            />
          </View>
        </View>

        <View style={styles.amountDisplay}>
          <Text style={styles.amountLabel}>AMOUNT TO DEPOSIT</Text>
          <View style={styles.amountRow}>
            <Text style={styles.amountValue}>{amountETB || "0"}</Text>
            <Text style={styles.currency}>ETB</Text>
          </View>
        </View>

        <CustomNumpad onPressNumber={handleNumpadPress} onPressBackspace={handleBackspace} />

        <View style={styles.swipeWrapper}>
          <SwipeToConfirm onConfirm={handleSubmit} loading={loading} title="Swipe to Cash In" />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1, backgroundColor: colors.bgLight },
  absoluteHeader: {
    position: "absolute",
    top: -100, // Extend up to cover safe area
    left: 0,
    right: 0,
    height: Dimensions.get("window").height * 0.45,
    backgroundColor: colors.primaryDark,
    borderBottomLeftRadius: 40,
    borderBottomRightRadius: 40,
  },
  header: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
    alignItems: "center",
  },
  title: { ...typography.title, color: colors.textInverse, marginBottom: 4 },
  subtitle: { fontSize: 14, color: colors.textMutedInverse },
  
  content: {
    paddingHorizontal: spacing.lg,
    alignItems: "center",
  },
  inputCard: {
    width: "100%",
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.xl,
  },
  label: { ...typography.captionBold, color: colors.textSecondary, marginBottom: spacing.sm },
  inputWrapper: {
    borderBottomWidth: 1,
    borderColor: colors.border,
    paddingBottom: spacing.sm,
  },
  input: { fontSize: 18, color: colors.textPrimary, fontWeight: "500" },

  amountDisplay: {
    alignItems: "center",
    marginBottom: spacing.lg,
  },
  amountLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.textSecondary,
    letterSpacing: 1,
    marginBottom: spacing.sm,
  },
  amountRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: spacing.sm,
  },
  amountValue: {
    fontSize: 56,
    fontWeight: "900",
    color: colors.textPrimary,
    letterSpacing: -2,
    lineHeight: 64,
  },
  currency: {
    fontSize: 20,
    fontWeight: "700",
    color: colors.textSecondary,
    paddingBottom: 8,
  },
  
  swipeWrapper: {
    width: "100%",
    marginTop: spacing.xl,
    paddingHorizontal: spacing.xl,
  },
});
