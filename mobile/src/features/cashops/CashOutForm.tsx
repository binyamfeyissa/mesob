import { useState, useEffect } from "react";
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
  CheckmarkCircle02Icon,
  ArrowRight01Icon,
  Shield01Icon,
  Edit02Icon,
  RefreshIcon,
  Alert01Icon,
} from "@hugeicons/core-free-icons";
import { useQueryClient } from "@tanstack/react-query";
import { generateCaptureKey } from "../../sync/idempotency";
import { operationQueue } from "../../sync/queue";
import { PhoneInput, toFullMsisdn } from "../../components/PhoneInput";
import { apiFetch, ApiError, getAccessToken } from "../../api/client";

export function CashOutForm() {
  const queryClient = useQueryClient();
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1 Inputs
  const [msisdn, setMsisdn] = useState("");
  const [amountETB, setAmountETB] = useState("");

  // Step 2 Inputs & Timer
  const [authCode, setAuthCode] = useState("");
  const [cooldown, setCooldown] = useState(60);
  const [reqLoading, setReqLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Step 3 Success Output
  const [disburseResult, setDisburseResult] = useState<{
    fullMsisdn: string;
    amountETB: number;
    txnId: string;
    isOffline?: boolean;
  } | null>(null);

  const parsedAmount = parseFloat(amountETB) || 0;

  // 60-second OTP Cooldown Timer
  useEffect(() => {
    let timer: any;
    if (step === 2 && cooldown > 0) {
      timer = setInterval(() => {
        setCooldown((prev) => Math.max(0, prev - 1));
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [step, cooldown]);

  // Step 1 -> Step 2: Validate phone & amount, verify customer user exists, request cash-out OTP
  const handleRequestOtp = async () => {
    setErrorMsg(null);
    const fullMsisdn = toFullMsisdn(msisdn);

    if (!fullMsisdn || fullMsisdn.length < 13) {
      setErrorMsg("Valid 9-digit Ethiopian customer phone number is required.");
      return;
    }
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setErrorMsg("Please enter a valid cash out amount in ETB.");
      return;
    }

    setReqLoading(true);
    try {
      if (getAccessToken()) {
        // Request OTP from backend which also validates user existence
        await apiFetch("/agent/cash-out/otp", {
          method: "POST",
          body: JSON.stringify({
            customer_msisdn: fullMsisdn,
          }),
        });
      }
      setAuthCode("");
      setCooldown(60);
      setStep(2);
    } catch (e: any) {
      if (e instanceof ApiError && (e.status === 404 || e.code === "USER_NOT_FOUND")) {
        setErrorMsg(`Customer account with phone number ${fullMsisdn} was not found. Please verify the phone number or onboard the customer first.`);
      } else {
        setErrorMsg(e?.message || "Customer verification failed. Please check the phone number.");
      }
    } finally {
      setReqLoading(false);
    }
  };

  // Resend OTP
  const handleResendOtp = async () => {
    if (cooldown > 0) return;
    setErrorMsg(null);
    const fullMsisdn = toFullMsisdn(msisdn);
    setReqLoading(true);
    try {
      if (getAccessToken()) {
        await apiFetch("/agent/cash-out/otp", {
          method: "POST",
          body: JSON.stringify({
            customer_msisdn: fullMsisdn,
          }),
        });
      }
      setCooldown(60);
      Alert.alert("Code Resent", `A new authorization code has been sent to ${fullMsisdn}.`);
    } catch (e: any) {
      setErrorMsg(e?.message || "Failed to resend authorization code.");
    } finally {
      setReqLoading(false);
    }
  };

  // Step 2 -> Step 3: Verify OTP & execute cash out disbursal
  const handleConfirmDisbursal = async () => {
    setErrorMsg(null);
    const fullMsisdn = toFullMsisdn(msisdn);

    if (!authCode || authCode.trim().length < 4) {
      setErrorMsg("Please enter the 6-digit authorization code sent to customer.");
      return;
    }

    setLoading(true);
    const captureKey = generateCaptureKey();
    const amountMinor = Math.round(parsedAmount * 100);

    try {
      if (getAccessToken()) {
        const res = await apiFetch<any>("/agent/cash-out", {
          method: "POST",
          headers: { "Idempotency-Key": captureKey },
          body: JSON.stringify({
            user_msisdn: fullMsisdn,
            amount_minor: amountMinor,
            authorisation_code: authCode.trim(),
            captured_at: new Date().toISOString(),
          }),
        });

        setDisburseResult({
          fullMsisdn,
          amountETB: parsedAmount,
          txnId: res?.data?.transaction_id || captureKey.slice(0, 12).toUpperCase(),
          isOffline: false,
        });

        // Refresh agent float and recent transactions globally
        queryClient.invalidateQueries({ queryKey: ["agent-float"] });
        queryClient.invalidateQueries({ queryKey: ["agent-recent-transactions"] });
      } else {
        operationQueue.enqueue({
          id: captureKey,
          type: "CASH_OUT",
          payload: { user_msisdn: fullMsisdn, amount_minor: amountMinor, authorisation_code: authCode.trim() },
          capturedAt: new Date().toISOString(),
        });

        setDisburseResult({
          fullMsisdn,
          amountETB: parsedAmount,
          txnId: captureKey.slice(0, 12),
          isOffline: true,
        });
      }

      setStep(3);
    } catch (e: any) {
      if (e instanceof ApiError && e.status >= 400 && e.status < 500) {
        const rawMsg = e.message || "Transaction failed";
        const cleanMsg = rawMsg.includes(":") ? rawMsg.split(":").slice(1).join(":").trim() : rawMsg;
        setErrorMsg(cleanMsg || rawMsg);
      } else {
        operationQueue.enqueue({
          id: captureKey,
          type: "CASH_OUT",
          payload: { user_msisdn: fullMsisdn, amount_minor: amountMinor, authorisation_code: authCode.trim() },
          capturedAt: new Date().toISOString(),
        });

        setDisburseResult({
          fullMsisdn,
          amountETB: parsedAmount,
          txnId: captureKey.slice(0, 12),
          isOffline: true,
        });

        setStep(3);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setMsisdn("");
    setAmountETB("");
    setAuthCode("");
    setErrorMsg(null);
    setDisburseResult(null);
    setStep(1);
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
          Disburse physical cash to customer after verifying their 6-digit withdrawal authorization code.
        </Text>
      </View>

      {/* STEP INDICATOR ROW */}
      <View style={styles.stepIndicatorRow}>
        <View style={[styles.stepBadge, step >= 1 && styles.stepBadgeActive]}>
          <Text style={[styles.stepBadgeText, step >= 1 && styles.stepBadgeTextActive]}>1. Request OTP</Text>
        </View>
        <View style={styles.stepLine} />
        <View style={[styles.stepBadge, step >= 2 && styles.stepBadgeActive]}>
          <Text style={[styles.stepBadgeText, step >= 2 && styles.stepBadgeTextActive]}>2. Verify Code</Text>
        </View>
        <View style={styles.stepLine} />
        <View style={[styles.stepBadge, step === 3 && styles.stepBadgeActive]}>
          <Text style={[styles.stepBadgeText, step === 3 && styles.stepBadgeTextActive]}>3. Disburse</Text>
        </View>
      </View>

      {/* Global Error Banner */}
      {errorMsg ? (
        <View style={styles.errorBox}>
          <HugeiconsIcon icon={Alert01Icon} size={16} color="#DC2626" />
          <Text style={styles.errorBoxText}>{errorMsg}</Text>
        </View>
      ) : null}

      {/* STEP 1: PHONE NUMBER & WITHDRAWAL AMOUNT */}
      {step === 1 && (
        <View style={styles.card}>
          <Text style={styles.sectionHeading}>STEP 1: CUSTOMER & AMOUNT</Text>

          {/* Customer Phone Input Component */}
          <View style={{ marginBottom: 16 }}>
            <PhoneInput
              label="CUSTOMER PHONE NUMBER *"
              value={msisdn}
              onChangeText={(val) => {
                setMsisdn(val);
                if (errorMsg) setErrorMsg(null);
              }}
            />
          </View>

          {/* Withdrawal Amount Card */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>WITHDRAWAL AMOUNT (ETB) *</Text>
            <View style={styles.amountDisplay}>
              <Text style={styles.currencyPrefix}>ETB</Text>
              <TextInput
                style={styles.amountInput}
                value={amountETB}
                onChangeText={(val) => {
                  setAmountETB(val);
                  if (errorMsg) setErrorMsg(null);
                }}
                keyboardType="decimal-pad"
                placeholder="0.00"
                placeholderTextColor="#CBD5E1"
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

          <TouchableOpacity
            style={[styles.primaryBtn, reqLoading && styles.btnDisabled]}
            onPress={handleRequestOtp}
            disabled={reqLoading}
            activeOpacity={0.85}
          >
            {reqLoading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Text style={styles.primaryBtnText}>Request Cash Out OTP</Text>
                <HugeiconsIcon icon={ArrowRight01Icon} size={18} color="#FFFFFF" />
              </>
            )}
          </TouchableOpacity>
        </View>
      )}

      {/* STEP 2: AUTHORIZATION CODE (OTP) VERIFICATION */}
      {step === 2 && (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.iconBgAmber}>
              <HugeiconsIcon icon={Shield01Icon} size={20} color="#D97706" />
            </View>
            <View style={styles.headerTextWrap}>
              <Text style={styles.cardTitle}>Enter Authorization Code</Text>
              <Text style={styles.cardSubtitle}>Ask customer for the 6-digit OTP code sent via SMS</Text>
            </View>
          </View>

          {/* Customer & Amount Summary Box */}
          <View style={styles.summaryBox}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryKey}>Customer Phone:</Text>
              <Text style={styles.summaryVal}>{toFullMsisdn(msisdn)}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryKey}>Disbursal Amount:</Text>
              <Text style={styles.summaryValHighlight}>
                {parsedAmount.toLocaleString("en-US", { minimumFractionDigits: 2 })} ETB
              </Text>
            </View>

            <TouchableOpacity
              style={styles.editBtn}
              onPress={() => setStep(1)}
            >
              <HugeiconsIcon icon={Edit02Icon} size={14} color="#173B8F" />
              <Text style={styles.editBtnText}>Edit Details</Text>
            </TouchableOpacity>
          </View>

          {/* OTP Code Input */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>6-DIGIT AUTHORIZATION CODE *</Text>
            <TextInput
              style={styles.otpInput}
              value={authCode}
              onChangeText={(txt) => {
                setAuthCode(txt);
                if (errorMsg) setErrorMsg(null);
              }}
              keyboardType="number-pad"
              placeholder="123456"
              placeholderTextColor="#94A3B8"
              maxLength={6}
              autoFocus={true}
            />
          </View>

          {/* Resend OTP button with 60s cooldown timer */}
          <TouchableOpacity
            style={[styles.resendBtn, (cooldown > 0 || reqLoading) && styles.resendBtnDisabled]}
            onPress={handleResendOtp}
            disabled={cooldown > 0 || reqLoading}
            activeOpacity={0.7}
          >
            {reqLoading ? (
              <ActivityIndicator size="small" color="#173B8F" />
            ) : (
              <>
                <HugeiconsIcon icon={RefreshIcon} size={14} color={cooldown > 0 ? "#94A3B8" : "#173B8F"} />
                <Text style={[styles.resendBtnText, cooldown > 0 && styles.resendBtnTextDisabled]}>
                  {cooldown > 0
                    ? `Resend Authorization Code (${cooldown}s)`
                    : "Resend Authorization Code"}
                </Text>
              </>
            )}
          </TouchableOpacity>

          {/* Submit Action */}
          <TouchableOpacity
            style={[styles.primaryBtn, loading && styles.btnDisabled]}
            onPress={handleConfirmDisbursal}
            disabled={loading}
            activeOpacity={0.85}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Text style={styles.primaryBtnText}>Confirm & Disburse Cash</Text>
                <HugeiconsIcon icon={CheckmarkCircle02Icon} size={18} color="#FFFFFF" />
              </>
            )}
          </TouchableOpacity>
        </View>
      )}

      {/* STEP 3: SUCCESS CONFIRMATION */}
      {step === 3 && disburseResult && (
        <View style={styles.successCard}>
          <View style={styles.successHeader}>
            <View style={styles.successIconBg}>
              <HugeiconsIcon icon={CheckmarkCircle02Icon} size={48} color="#059669" />
            </View>
            <Text style={styles.successAmount}>
              {disburseResult.amountETB.toLocaleString("en-US", { minimumFractionDigits: 2 })}<Text style={styles.successCurrency}> ETB</Text>
            </Text>
            <Text style={styles.successTitle}>Cash Out Successful</Text>
            <Text style={styles.successSubtitle}>
              Physical cash has been securely disbursed to customer <Text style={{ fontWeight: "800", color: "#1E293B" }}>{disburseResult.fullMsisdn}</Text>.
            </Text>
          </View>

          <View style={styles.detailsBox}>
            <View style={styles.detailRow}>
              <Text style={styles.detailKey}>Transaction ID</Text>
              <Text style={styles.detailVal}>{disburseResult.txnId}</Text>
            </View>

            <View style={styles.detailDivider} />

            <View style={styles.detailRow}>
              <Text style={styles.detailKey}>Customer Phone</Text>
              <Text style={styles.detailVal}>{disburseResult.fullMsisdn}</Text>
            </View>

            <View style={styles.detailDivider} />

            <View style={styles.detailRow}>
              <Text style={styles.detailKey}>Status</Text>
              <View style={styles.statusBadge}>
                <Text style={styles.statusBadgeText}>
                  {disburseResult.isOffline ? "SAVED OFFLINE" : "COMPLETED"}
                </Text>
              </View>
            </View>
          </View>

          <TouchableOpacity
            style={styles.successBtn}
            onPress={handleReset}
            activeOpacity={0.85}
          >
            <Text style={styles.successBtnText}>Done</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 14,
  },

  heroCard: {
    backgroundColor: "#C2410C",
    borderRadius: 22,
    padding: 20,
    overflow: "hidden",
    position: "relative",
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
    marginBottom: 10,
  },

  heroBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 100,
    gap: 6,
  },

  badgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#FFEDD5",
  },

  badgeText: {
    fontSize: 9,
    fontWeight: "800",
    color: "#FFFFFF",
    letterSpacing: 0.8,
  },

  commissionChip: {
    backgroundColor: "#FFEDD5",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },

  commissionChipText: {
    fontSize: 10,
    fontWeight: "800",
    color: "#9A3412",
  },

  heroTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#FFFFFF",
    marginBottom: 4,
  },

  heroDesc: {
    fontSize: 12,
    color: "#FFEDD5",
    lineHeight: 18,
  },

  stepIndicatorRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },

  stepBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: "#F1F5F9",
  },

  stepBadgeActive: {
    backgroundColor: "#EFF6FF",
    borderWidth: 1,
    borderColor: "#BFDBFE",
  },

  stepBadgeText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#64748B",
  },

  stepBadgeTextActive: {
    color: "#173B8F",
    fontWeight: "800",
  },

  stepLine: {
    flex: 1,
    height: 1,
    backgroundColor: "#CBD5E1",
    marginHorizontal: 4,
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
    marginBottom: 14,
  },

  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 16,
  },

  iconBgAmber: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: "#FEF3C7",
    alignItems: "center",
    justifyContent: "center",
  },

  headerTextWrap: {
    flex: 1,
  },

  cardTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0F172A",
  },

  cardSubtitle: {
    fontSize: 11,
    color: "#64748B",
    marginTop: 2,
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

  amountDisplay: {
    flexDirection: "row",
    alignItems: "center",
    height: 52,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: "#C2410C",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 14,
    gap: 8,
  },

  currencyPrefix: {
    fontSize: 14,
    fontWeight: "800",
    color: "#C2410C",
  },

  amountInput: {
    flex: 1,
    fontSize: 20,
    fontWeight: "800",
    color: "#0F172A",
  },

  presetGrid: {
    flexDirection: "row",
    gap: 8,
    marginTop: 10,
  },

  presetChip: {
    flex: 1,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    alignItems: "center",
    justifyContent: "center",
  },

  presetChipActive: {
    backgroundColor: "#FFEDD5",
    borderColor: "#C2410C",
  },

  presetText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#64748B",
  },

  presetTextActive: {
    color: "#9A3412",
    fontWeight: "800",
  },

  summaryBox: {
    backgroundColor: "#F8FAFC",
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    marginBottom: 16,
    gap: 8,
  },

  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  summaryKey: {
    fontSize: 11,
    color: "#64748B",
    fontWeight: "600",
  },

  summaryVal: {
    fontSize: 12,
    fontWeight: "800",
    color: "#0F172A",
  },

  summaryValHighlight: {
    fontSize: 14,
    fontWeight: "800",
    color: "#C2410C",
  },

  editBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    alignSelf: "flex-end",
    marginTop: 4,
  },

  editBtnText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#173B8F",
  },

  otpInput: {
    height: 52,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: "#173B8F",
    backgroundColor: "#F8FAFC",
    paddingHorizontal: 16,
    fontSize: 22,
    fontWeight: "800",
    color: "#0F172A",
    letterSpacing: 10,
    textAlign: "center",
  },

  resendBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginBottom: 16,
  },
  resendBtnDisabled: {
    opacity: 0.6,
  },

  resendBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#173B8F",
  },
  resendBtnTextDisabled: {
    color: "#94A3B8",
  },

  primaryBtn: {
    height: 50,
    borderRadius: 14,
    backgroundColor: "#C2410C",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 4,
  },

  btnDisabled: {
    opacity: 0.6,
  },

  primaryBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },

  successCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: "#F1F5F9",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.06,
    shadowRadius: 24,
    elevation: 8,
  },

  successHeader: {
    alignItems: "center",
    marginBottom: 24,
  },

  successIconBg: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#ECFDF5",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
    borderWidth: 6,
    borderColor: "#D1FAE5",
  },

  successAmount: {
    fontSize: 36,
    fontWeight: "900",
    color: "#022c22",
    marginBottom: 8,
    letterSpacing: -1,
  },

  successCurrency: {
    fontSize: 20,
    fontWeight: "600",
    color: "#059669",
  },

  successTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 6,
  },

  successSubtitle: {
    fontSize: 13,
    color: "#64748B",
    textAlign: "center",
    lineHeight: 20,
    paddingHorizontal: 12,
  },

  detailsBox: {
    backgroundColor: "#F8FAFC",
    borderRadius: 16,
    padding: 16,
    marginBottom: 24,
    width: "100%",
  },

  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 4,
  },

  detailDivider: {
    height: 1,
    backgroundColor: "#E2E8F0",
    marginVertical: 12,
  },

  detailKey: {
    fontSize: 12,
    color: "#64748B",
    fontWeight: "500",
  },

  detailVal: {
    fontSize: 13,
    fontWeight: "700",
    color: "#0F172A",
  },

  statusBadge: {
    backgroundColor: "#ECFDF5",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },

  statusBadgeText: {
    fontSize: 10,
    fontWeight: "800",
    color: "#059669",
    letterSpacing: 0.5,
  },

  successBtn: {
    backgroundColor: "#0F172A",
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
    width: "100%",
  },

  successBtnText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
});
