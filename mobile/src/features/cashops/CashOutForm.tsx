import { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Image,
  ActivityIndicator,
} from "react-native";
import { HugeiconsIcon } from "@hugeicons/react-native";
import {
  SmartPhone01Icon,
  Coins01Icon,
  SentIcon,
  ArrowUp01Icon,
  Shield01Icon,
} from "@hugeicons/core-free-icons";
import { generateCaptureKey } from "../../sync/idempotency";
import { operationQueue } from "../../sync/queue";
import { colors } from "../../theme/tokens";
import { sanitizeEthiopianPhone, toFullMsisdn } from "../../components/PhoneInput";
import { apiFetch, ApiError, getAccessToken } from "../../api/client";

export function CashOutForm() {
  const [msisdn, setMsisdn] = useState("");
  const [amountETB, setAmountETB] = useState("");
  const [authCode, setAuthCode] = useState("");
  const [loading, setLoading] = useState(false);

  const parsedAmount = parseFloat(amountETB) || 0;

  const handleSubmit = async () => {
    const fullMsisdn = toFullMsisdn(msisdn);
    if (!fullMsisdn || fullMsisdn.length < 13 || isNaN(parsedAmount) || parsedAmount <= 0 || !authCode) {
      Alert.alert("Invalid input", "Enter a valid 9-digit phone number, amount, and authorization code.");
      return;
    }
    setLoading(true);
    const captureKey = generateCaptureKey();
    const amountMinor = Math.round(parsedAmount * 100);

    try {
      if (getAccessToken()) {
        await apiFetch("/agent/cash-out", {
          method: "POST",
          headers: { "Idempotency-Key": captureKey },
          body: JSON.stringify({
            user_msisdn: fullMsisdn,
            amount_minor: amountMinor,
            authorisation_code: authCode,
            captured_at: new Date().toISOString(),
          }),
        });
        Alert.alert("Success", `Cash-out of ${parsedAmount.toLocaleString("en-US")} ETB for ${fullMsisdn} completed.`);
      } else {
        operationQueue.enqueue({
          id: captureKey,
          type: "CASH_OUT",
          payload: { user_msisdn: fullMsisdn, amount_minor: amountMinor, authorisation_code: authCode },
          capturedAt: new Date().toISOString(),
        });
        Alert.alert("Saved Offline", `Cash-out for ${fullMsisdn} saved. Sync when back online.`);
      }
      setMsisdn("");
      setAmountETB("");
      setAuthCode("");
    } catch (e: any) {
      if (e instanceof ApiError && e.status >= 400 && e.status < 500) {
        // Business logic failure from server (e.g. 422 USER_NOT_FOUND)
        // Show clean error message and DO NOT enqueue for offline sync!
        const rawMsg = e.message || "Transaction failed";
        const cleanMsg = rawMsg.includes(":") ? rawMsg.split(":").slice(1).join(":").trim() : rawMsg;
        Alert.alert("Cash Out Failed", cleanMsg || rawMsg);
      } else {
        // True network drop or offline failure
        operationQueue.enqueue({
          id: captureKey,
          type: "CASH_OUT",
          payload: { user_msisdn: fullMsisdn, amount_minor: amountMinor, authorisation_code: authCode },
          capturedAt: new Date().toISOString(),
        });
        Alert.alert("Saved Offline", `Couldn't reach server. Cash-out saved for sync.`);
        setMsisdn("");
        setAmountETB("");
        setAuthCode("");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* Hero Header Card */}
      <View style={styles.heroCard}>
        <Image
          source={require("../../assets/images/mesob icon for light background.png")}
          style={styles.heroWatermark}
          resizeMode="contain"
        />

        <View style={styles.heroTop}>
          <View style={styles.heroBadge}>
            <View style={styles.badgeDot} />
            <Text style={styles.badgeText}>CUSTOMER CASHOUT</Text>
          </View>
          <View style={styles.commissionChip}>
            <Text style={styles.commissionChipText}>Earn Commission</Text>
          </View>
        </View>

        <Text style={styles.heroTitle}>Customer Cash Out</Text>
        <Text style={styles.heroDesc}>
          Disburse physical cash to customer after verifying their withdrawal authorization request.
        </Text>
      </View>

      {/* Customer Phone / Code Input Card */}
      <View style={styles.card}>
        <Text style={styles.cardLabel}>CUSTOMER PHONE NUMBER</Text>
        <View style={styles.phoneInputRow}>
          <View style={styles.flagBadge}>
            <Text style={styles.flagEmoji}>🇪🇹</Text>
            <Text style={styles.countryCode}>+251</Text>
          </View>
          <TextInput
            style={styles.phoneInput}
            value={msisdn}
            onChangeText={(val) => setMsisdn(sanitizeEthiopianPhone(val))}
            keyboardType="phone-pad"
            placeholder="911 223 344"
            placeholderTextColor="#94A3B8"
            maxLength={11}
            accessibilityLabel="Customer phone number"
          />
          <HugeiconsIcon icon={SmartPhone01Icon} size={20} color="#64748B" />
        </View>
      </View>

      {/* Withdrawal Amount Card */}
      <View style={styles.card}>
        <Text style={styles.cardLabel}>WITHDRAWAL AMOUNT (ETB)</Text>
        
        <View style={styles.amountDisplay}>
          <Text style={styles.currencyPrefix}>ETB</Text>
          <TextInput
            style={styles.amountInput}
            value={amountETB}
            onChangeText={setAmountETB}
            keyboardType="decimal-pad"
            placeholder="0"
            placeholderTextColor="#CBD5E1"
            accessibilityLabel="Withdrawal Amount"
          />
        </View>

        {/* Quick Amount Preset Chips */}
        <View style={styles.presetGrid}>
          {[100, 500, 1000, 5000].map((preset) => (
            <TouchableOpacity
              key={preset}
              style={[
                styles.presetChip,
                parsedAmount === preset && styles.presetChipActive,
              ]}
              onPress={() => setAmountETB(preset.toString())}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.presetText,
                  parsedAmount === preset && styles.presetTextActive,
                ]}
              >
                +{preset.toLocaleString("en-US")}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Authorisation Code Card */}
      <View style={styles.card}>
        <Text style={styles.cardLabel}>AUTHORISATION CODE</Text>
        <View style={styles.phoneInputRow}>
          <TextInput
            style={styles.phoneInput}
            value={authCode}
            onChangeText={setAuthCode}
            keyboardType="number-pad"
            placeholder="123456"
            placeholderTextColor="#94A3B8"
            accessibilityLabel="Authorisation code"
          />
          <HugeiconsIcon icon={Shield01Icon} size={20} color="#64748B" />
        </View>
      </View>

      {/* Transaction Summary Card */}
      {parsedAmount > 0 && (
        <View style={styles.summaryCard}>
          <View style={styles.summaryTitleRow}>
            <HugeiconsIcon icon={Coins01Icon} size={18} color="#C2410C" />
            <Text style={styles.summaryTitle}>Withdrawal Summary</Text>
          </View>

          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Customer Phone:</Text>
            <Text style={styles.summaryValue}>+251 {msisdn || "—"}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Cashout Amount:</Text>
            <Text style={styles.summaryValueHighlight}>
              ETB {parsedAmount.toLocaleString("en-US", { minimumFractionDigits: 2 })}
            </Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Verification Status:</Text>
            <Text style={styles.summaryValue}>Ready for Cashout ⚡</Text>
          </View>
        </View>
      )}

      {/* Submit Action Button */}
      <TouchableOpacity
        style={[styles.submitBtn, loading && styles.btnDisabled]}
        onPress={handleSubmit}
        disabled={loading}
        activeOpacity={0.85}
      >
        {loading ? (
          <ActivityIndicator color="#FFF" />
        ) : (
          <View style={styles.submitBtnContent}>
            <HugeiconsIcon icon={ArrowUp01Icon} size={20} color="#FFF" />
            <Text style={styles.submitBtnText}>Confirm Cash Out Withdrawal</Text>
          </View>
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    gap: 16,
  },

  heroCard: {
    backgroundColor: "#C2410C",
    borderRadius: 24,
    padding: 20,
    position: "relative",
    overflow: "hidden",
    shadowColor: "#C2410C",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 14,
    elevation: 4,
  },
  heroWatermark: {
    position: "absolute",
    right: -20,
    bottom: -20,
    width: 140,
    height: 140,
    opacity: 0.12,
  },
  heroTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  heroBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(255, 255, 255, 0.16)",
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.25)",
  },
  badgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#F59E0B",
  },
  badgeText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  commissionChip: {
    backgroundColor: "rgba(245, 158, 11, 0.2)",
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: "rgba(245, 158, 11, 0.4)",
  },
  commissionChipText: {
    color: "#FDE68A",
    fontSize: 10,
    fontWeight: "800",
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#FFFFFF",
    marginBottom: 4,
    letterSpacing: -0.4,
  },
  heroDesc: {
    fontSize: 12,
    lineHeight: 17,
    color: "rgba(255, 255, 255, 0.8)",
  },

  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: "#E8EDF3",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.03,
    shadowRadius: 10,
    elevation: 2,
  },
  cardLabel: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.8,
    color: "#64748B",
    marginBottom: 10,
  },

  phoneInputRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8FAFC",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    paddingHorizontal: 12,
    height: 52,
    gap: 10,
  },
  flagBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingRight: 8,
    borderRightWidth: 1,
    borderRightColor: "#CBD5E1",
  },
  flagEmoji: { fontSize: 16 },
  countryCode: { fontSize: 14, fontWeight: "700", color: "#1E293B" },
  phoneInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
  },

  amountDisplay: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8FAFC",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    paddingHorizontal: 16,
    height: 60,
    marginBottom: 12,
  },
  currencyPrefix: {
    fontSize: 18,
    fontWeight: "800",
    color: "#64748B",
    marginRight: 8,
  },
  amountInput: {
    flex: 1,
    fontSize: 28,
    fontWeight: "900",
    color: "#0F172A",
    letterSpacing: -1,
  },

  presetGrid: {
    flexDirection: "row",
    gap: 8,
  },
  presetChip: {
    flex: 1,
    backgroundColor: "#FFF7ED",
    borderWidth: 1,
    borderColor: "#FFEDD5",
    borderRadius: 12,
    paddingVertical: 8,
    alignItems: "center",
  },
  presetChipActive: {
    backgroundColor: "#C2410C",
    borderColor: "#C2410C",
  },
  presetText: {
    fontSize: 12,
    fontWeight: "800",
    color: "#C2410C",
  },
  presetTextActive: {
    color: "#FFFFFF",
  },

  summaryCard: {
    backgroundColor: "#FFF7ED",
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: "#FFEDD5",
    gap: 8,
  },
  summaryTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 4,
  },
  summaryTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: "#1E293B",
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  summaryLabel: {
    fontSize: 12,
    color: "#64748B",
  },
  summaryValue: {
    fontSize: 12,
    fontWeight: "700",
    color: "#1E293B",
  },
  summaryValueHighlight: {
    fontSize: 13,
    fontWeight: "800",
    color: "#C2410C",
  },

  submitBtn: {
    backgroundColor: "#C2410C",
    height: 54,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#C2410C",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 4,
    marginTop: 4,
  },
  btnDisabled: { opacity: 0.6 },
  submitBtnContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  submitBtnText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800",
  },
});
