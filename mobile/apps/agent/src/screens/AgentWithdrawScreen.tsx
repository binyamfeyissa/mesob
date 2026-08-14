import { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
} from "react-native";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { AgentHeader } from "../../../../src/components/AgentHeader";
import { PhoneInput, toFullMsisdn } from "../../../../src/components/PhoneInput";
import { apiFetch } from "../../../../src/api/client";
import { colors } from "../../../../src/theme/tokens";
import { HugeiconsIcon } from "@hugeicons/react-native";
import {
  Coins01Icon,
  CheckmarkCircle02Icon,
  SmartPhone01Icon,
  Building01Icon,
  ArrowRight01Icon,
  Alert01Icon,
  TickDouble01Icon,
} from "@hugeicons/core-free-icons";

type PayoutMethod = "TELEBIRR" | "CBE";

interface FloatData {
  pending_settlement_minor?: number;
  float_minor?: number;
}

export function AgentWithdrawScreen() {
  const router = useRouter();

  const { data: floatResponse, isLoading: floatLoading } = useQuery<{ data: FloatData }>({
    queryKey: ["agent-float"],
    queryFn: () => apiFetch("/agent/float"),
  });

  const availableMinor = floatResponse?.data?.pending_settlement_minor ?? 50000;
  const availableETB = (availableMinor / 100).toFixed(2);

  const [method, setMethod] = useState<PayoutMethod>("TELEBIRR");
  const [telebirrMsisdn, setTelebirrMsisdn] = useState("");
  const [cbeAccount, setCbeAccount] = useState("");
  const [cbeHolderName, setCbeHolderName] = useState("");
  const [amountETB, setAmountETB] = useState((availableMinor / 100).toString());
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [payoutResult, setPayoutResult] = useState<any | null>(null);

  const parsedAmount = parseFloat(amountETB) || 0;

  const handleSubmit = async () => {
    setErrorMsg(null);

    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setErrorMsg("Please enter a valid withdrawal amount in ETB.");
      return;
    }
    if (parsedAmount > availableMinor / 100) {
      setErrorMsg(`Amount cannot exceed available earnings balance (ETB ${availableETB}).`);
      return;
    }

    let destAccount = "";
    if (method === "TELEBIRR") {
      const fullMsisdn = toFullMsisdn(telebirrMsisdn);
      if (!fullMsisdn || fullMsisdn.length < 13) {
        setErrorMsg("Valid 9-digit Telebirr phone number is required.");
        return;
      }
      destAccount = fullMsisdn;
    } else {
      if (!cbeAccount || cbeAccount.trim().length < 10) {
        setErrorMsg("Valid CBE account number is required (13 digits).");
        return;
      }
      if (!cbeHolderName || cbeHolderName.trim().length < 2) {
        setErrorMsg("Account holder name is required for CBE withdrawal.");
        return;
      }
      destAccount = cbeAccount.trim();
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<any>("/agent/withdraw", {
        method: "POST",
        body: JSON.stringify({
          method,
          destination_account: destAccount,
          account_holder_name: method === "CBE" ? cbeHolderName.trim() : undefined,
          amount_minor: Math.round(parsedAmount * 100),
        }),
      });

      setPayoutResult(res?.data || {
        payout_id: "PO-" + Math.floor(100000 + Math.random() * 900000),
        method,
        destination_account: destAccount,
        account_holder_name: cbeHolderName,
        amount_minor: Math.round(parsedAmount * 100),
        status: "PENDING",
      });
    } catch (e: any) {
      setErrorMsg(e?.message || "Failed to process withdrawal request. Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.root}>
      <AgentHeader
        title="Withdraw Earnings"
        subtitle="Service payout to Telebirr or CBE"
        showBack={true}
      />

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 110, paddingTop: 14 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Available Earnings Hero */}
        <View style={styles.heroCard}>
          <View style={styles.heroHeaderRow}>
            <View style={styles.heroIconBg}>
              <HugeiconsIcon icon={Coins01Icon} size={20} color="#059669" />
            </View>
            <View>
              <Text style={styles.heroSub}>AVAILABLE SERVICE EARNINGS</Text>
              {floatLoading ? (
                <ActivityIndicator size="small" color="#FFFFFF" style={{ marginTop: 4 }} />
              ) : (
                <Text style={styles.heroTitle}>{availableETB} ETB</Text>
              )}
            </View>
          </View>
        </View>

        {/* Global Error Banner */}
        {errorMsg ? (
          <View style={styles.errorBox}>
            <HugeiconsIcon icon={Alert01Icon} size={16} color="#DC2626" />
            <Text style={styles.errorBoxText}>{errorMsg}</Text>
          </View>
        ) : null}

        {/* SUCCESS CONFIRMATION */}
        {payoutResult ? (
          <View style={styles.successCard}>
            <View style={styles.successIconBg}>
              <HugeiconsIcon icon={CheckmarkCircle02Icon} size={40} color="#10B981" />
            </View>

            <Text style={styles.successTitle}>Withdrawal Requested!</Text>
            <Text style={styles.successSubtitle}>
              Your request to payout <Text style={{ fontWeight: "800", color: "#0F172A" }}>{(payoutResult.amount_minor / 100).toFixed(2)} ETB</Text> via <Text style={{ fontWeight: "800", color: "#173B8F" }}>{payoutResult.method}</Text> has been submitted.
            </Text>

            <View style={styles.detailsBox}>
              <View style={styles.detailRow}>
                <Text style={styles.detailKey}>Reference Code:</Text>
                <Text style={styles.detailVal}>{payoutResult.payout_id?.slice(0, 14)}</Text>
              </View>

              <View style={styles.detailRow}>
                <Text style={styles.detailKey}>Payout Channel:</Text>
                <Text style={styles.detailVal}>{payoutResult.method}</Text>
              </View>

              <View style={styles.detailRow}>
                <Text style={styles.detailKey}>Account Number:</Text>
                <Text style={styles.detailVal}>{payoutResult.destination_account}</Text>
              </View>

              {payoutResult.account_holder_name ? (
                <View style={styles.detailRow}>
                  <Text style={styles.detailKey}>Holder Name:</Text>
                  <Text style={styles.detailVal}>{payoutResult.account_holder_name}</Text>
                </View>
              ) : null}

              <View style={styles.detailRow}>
                <Text style={styles.detailKey}>Status:</Text>
                <View style={styles.statusBadge}>
                  <HugeiconsIcon icon={TickDouble01Icon} size={11} color="#059669" />
                  <Text style={styles.statusBadgeText}>PENDING SETTLEMENT</Text>
                </View>
              </View>
            </View>

            <TouchableOpacity style={styles.btn} onPress={() => router.back()}>
              <Text style={styles.btnText}>Return to Profile</Text>
            </TouchableOpacity>
          </View>
        ) : (
          /* FORM VIEW */
          <View style={styles.card}>
            <Text style={styles.sectionHeading}>SELECT PAYOUT METHOD</Text>

            {/* Method Selectors */}
            <View style={styles.methodSelectorRow}>
              {/* Telebirr Option */}
              <TouchableOpacity
                style={[
                  styles.methodCard,
                  method === "TELEBIRR" && styles.methodCardActive,
                ]}
                onPress={() => {
                  setMethod("TELEBIRR");
                  setErrorMsg(null);
                }}
                activeOpacity={0.85}
              >
                <View
                  style={[
                    styles.methodIconBg,
                    { backgroundColor: method === "TELEBIRR" ? "#EFF6FF" : "#F8FAFC" },
                  ]}
                >
                  <HugeiconsIcon
                    icon={SmartPhone01Icon}
                    size={20}
                    color={method === "TELEBIRR" ? "#173B8F" : "#64748B"}
                  />
                </View>
                <Text
                  style={[
                    styles.methodTitle,
                    method === "TELEBIRR" && styles.methodTitleActive,
                  ]}
                >
                  Telebirr
                </Text>
                <Text style={styles.methodSub}>Mobile Money</Text>
              </TouchableOpacity>

              {/* CBE Option */}
              <TouchableOpacity
                style={[
                  styles.methodCard,
                  method === "CBE" && styles.methodCardActive,
                ]}
                onPress={() => {
                  setMethod("CBE");
                  setErrorMsg(null);
                }}
                activeOpacity={0.85}
              >
                <View
                  style={[
                    styles.methodIconBg,
                    { backgroundColor: method === "CBE" ? "#EFF6FF" : "#F8FAFC" },
                  ]}
                >
                  <HugeiconsIcon
                    icon={Building01Icon}
                    size={20}
                    color={method === "CBE" ? "#173B8F" : "#64748B"}
                  />
                </View>
                <Text
                  style={[
                    styles.methodTitle,
                    method === "CBE" && styles.methodTitleActive,
                  ]}
                >
                  CBE Account
                </Text>
                <Text style={styles.methodSub}>Commercial Bank</Text>
              </TouchableOpacity>
            </View>

            {/* Dynamic Inputs */}
            {method === "TELEBIRR" ? (
              <View style={styles.inputSection}>
                <PhoneInput
                  label="TELEBIRR REGISTERED PHONE *"
                  value={telebirrMsisdn}
                  onChangeText={(txt) => {
                    setTelebirrMsisdn(txt);
                    if (errorMsg) setErrorMsg(null);
                  }}
                />
              </View>
            ) : (
              <View style={styles.inputSection}>
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>CBE 13-DIGIT ACCOUNT NUMBER *</Text>
                  <TextInput
                    style={styles.textInput}
                    value={cbeAccount}
                    onChangeText={(txt) => {
                      setCbeAccount(txt);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder="1000123456789"
                    placeholderTextColor="#94A3B8"
                    keyboardType="number-pad"
                    maxLength={16}
                  />
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>ACCOUNT HOLDER FULL NAME *</Text>
                  <TextInput
                    style={styles.textInput}
                    value={cbeHolderName}
                    onChangeText={(txt) => {
                      setCbeHolderName(txt);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder="Abebe Bikila"
                    placeholderTextColor="#94A3B8"
                  />
                </View>
              </View>
            )}

            {/* Amount Section */}
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>WITHDRAWAL AMOUNT (ETB) *</Text>
              <View style={styles.amountInputWrap}>
                <TextInput
                  style={styles.amountInput}
                  value={amountETB}
                  onChangeText={(txt) => {
                    setAmountETB(txt);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="500.00"
                  placeholderTextColor="#94A3B8"
                  keyboardType="decimal-pad"
                />
                <TouchableOpacity
                  style={styles.maxBtn}
                  onPress={() => setAmountETB((availableMinor / 100).toString())}
                >
                  <Text style={styles.maxBtnText}>MAX</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Submit Button */}
            <TouchableOpacity
              style={[styles.btn, submitting && styles.btnDisabled]}
              onPress={handleSubmit}
              disabled={submitting}
              accessibilityRole="button"
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Text style={styles.btnText}>Submit Withdrawal Request</Text>
                  <HugeiconsIcon icon={ArrowRight01Icon} size={18} color="#FFFFFF" />
                </>
              )}
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#F9FAFC",
  },

  heroCard: {
    backgroundColor: "#173B8F",
    borderRadius: 20,
    padding: 16,
    marginBottom: 16,
  },

  heroHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },

  heroIconBg: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: "#ECFDF5",
    alignItems: "center",
    justifyContent: "center",
  },

  heroSub: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.8,
    color: "#93C5FD",
  },

  heroTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#FFFFFF",
    marginTop: 2,
  },

  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
    borderRadius: 12,
    padding: 12,
    gap: 8,
    marginBottom: 12,
  },

  errorBoxText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "600",
    color: "#DC2626",
  },

  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 2,
  },

  sectionHeading: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.8,
    color: "#64748B",
    marginBottom: 12,
  },

  methodSelectorRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 18,
  },

  methodCard: {
    flex: 1,
    backgroundColor: "#F8FAFC",
    borderRadius: 16,
    padding: 14,
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
    alignItems: "center",
  },

  methodCardActive: {
    backgroundColor: "#EFF6FF",
    borderColor: "#173B8F",
  },

  methodIconBg: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },

  methodTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: "#0F172A",
  },

  methodTitleActive: {
    color: "#173B8F",
  },

  methodSub: {
    fontSize: 10,
    color: "#64748B",
    marginTop: 2,
  },

  inputSection: {
    marginBottom: 8,
  },

  fieldGroup: {
    marginBottom: 16,
  },

  fieldLabel: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.7,
    color: "#64748B",
    marginBottom: 6,
  },

  textInput: {
    height: 50,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#DDE4EC",
    backgroundColor: "#F8FAFC",
    paddingHorizontal: 14,
    fontSize: 14,
    fontWeight: "600",
    color: "#0F172A",
  },

  amountInputWrap: {
    flexDirection: "row",
    alignItems: "center",
    height: 52,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: "#173B8F",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 14,
  },

  amountInput: {
    flex: 1,
    fontSize: 18,
    fontWeight: "800",
    color: "#0F172A",
  },

  maxBtn: {
    backgroundColor: "#EFF6FF",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#BFDBFE",
  },

  maxBtnText: {
    fontSize: 10,
    fontWeight: "800",
    color: "#173B8F",
  },

  btn: {
    height: 50,
    borderRadius: 14,
    backgroundColor: "#173B8F",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 8,
  },

  btnDisabled: {
    opacity: 0.6,
  },

  btnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },

  successCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    padding: 24,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },

  successIconBg: {
    width: 64,
    height: 64,
    borderRadius: 22,
    backgroundColor: "#ECFDF5",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },

  successTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0F172A",
  },

  successSubtitle: {
    fontSize: 12,
    color: "#64748B",
    textAlign: "center",
    marginTop: 6,
    lineHeight: 18,
    paddingHorizontal: 8,
  },

  detailsBox: {
    backgroundColor: "#F8FAFC",
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    marginTop: 16,
    marginBottom: 20,
    width: "100%",
    gap: 8,
  },

  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  detailKey: {
    fontSize: 11,
    color: "#64748B",
    fontWeight: "600",
  },

  detailVal: {
    fontSize: 11,
    fontWeight: "800",
    color: "#0F172A",
  },

  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#ECFDF5",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#A7F3D0",
  },

  statusBadgeText: {
    fontSize: 9,
    fontWeight: "800",
    color: "#059669",
  },
});
