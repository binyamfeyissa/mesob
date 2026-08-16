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
  Modal,
  RefreshControl,
} from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { AgentHeader } from "../../../../src/components/AgentHeader";
import { PhoneInput, toFullMsisdn } from "../../../../src/components/PhoneInput";
import { apiFetch } from "../../../../src/api/client";
import { verifyPin, hasPinStored } from "../../../../src/utils/pin";
import { useAuthStore } from "../../../../src/lib/authStore";
import { getPayoutHistory, savePayoutRecord, type PayoutRecord } from "../../../../src/utils/payoutStorage";
import { colors } from "../../../../src/theme/tokens";
import { generateCaptureKey } from "../../../../src/sync/idempotency";
import { HugeiconsIcon } from "@hugeicons/react-native";
import {
  Coins01Icon,
  CheckmarkCircle02Icon,
  SmartPhone01Icon,
  Building01Icon,
  ArrowRight01Icon,
  Alert01Icon,
  TickDouble01Icon,
  Shield01Icon,
  Cancel01Icon,
  Calendar03Icon,
} from "@hugeicons/core-free-icons";

type PayoutMethod = "TELEBIRR" | "CBE";
type ViewTab = "FORM" | "HISTORY";

interface FloatData {
  pending_settlement_minor?: number;
  float_minor?: number;
}

export function AgentWithdrawScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = useAuthStore();

  const { data: floatResponse, isLoading: floatLoading } = useQuery<{ data: FloatData }>({
    queryKey: ["agent-float"],
    queryFn: () => apiFetch("/agent/float"),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  });

  const { data: withdrawalsResponse, isLoading: historyLoading } = useQuery<{ data: PayoutRecord[] }>({
    queryKey: ["agent-withdrawals"],
    retry: false,
    queryFn: async () => {
      try {
        const res = await apiFetch<any>("/agent/withdrawals");
        const serverData: PayoutRecord[] = Array.isArray(res?.data) ? res.data : [];
        const localData = await getPayoutHistory();
        const map = new Map<string, PayoutRecord>();
        for (const item of [...serverData, ...localData]) {
          if (item?.payout_id && !map.has(item.payout_id)) {
            map.set(item.payout_id, item);
          }
        }
        return { data: Array.from(map.values()) };
      } catch (err) {
        const localData = await getPayoutHistory();
        return { data: localData };
      }
    },
  });

  const payoutHistory = withdrawalsResponse?.data ?? [];
  const availableMinor = floatResponse?.data?.pending_settlement_minor ?? 50000;
  const availableETB = (availableMinor / 100).toFixed(2);

  const [activeTab, setActiveTab] = useState<ViewTab>("FORM");
  const [method, setMethod] = useState<PayoutMethod>("TELEBIRR");
  const [telebirrMsisdn, setTelebirrMsisdn] = useState("");
  const [cbeAccount, setCbeAccount] = useState("");
  const [cbeHolderName, setCbeHolderName] = useState("");
  const [amountETB, setAmountETB] = useState((availableMinor / 100).toString());
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [payoutResult, setPayoutResult] = useState<PayoutRecord | null>(null);

  // PIN Authorization Modal state
  const [showPinModal, setShowPinModal] = useState(false);
  const [pin, setPin] = useState("");
  const [pinError, setPinError] = useState<string | null>(null);
  const [verifyingPin, setVerifyingPin] = useState(false);

  const parsedAmount = parseFloat(amountETB) || 0;

  // Step 1: Validate inputs and open PIN Authorization Modal
  const handleInitiateWithdraw = () => {
    setErrorMsg(null);

    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setErrorMsg("Please enter a valid withdrawal amount in ETB.");
      return;
    }
    if (parsedAmount > availableMinor / 100) {
      setErrorMsg(`Amount cannot exceed available earnings balance (ETB ${availableETB}).`);
      return;
    }

    if (method === "TELEBIRR") {
      const fullMsisdn = toFullMsisdn(telebirrMsisdn);
      if (!fullMsisdn || fullMsisdn.length < 13) {
        setErrorMsg("Valid 9-digit Telebirr phone number is required.");
        return;
      }
    } else {
      if (!cbeAccount || cbeAccount.trim().length < 10) {
        setErrorMsg("Valid CBE account number is required (13 digits).");
        return;
      }
      if (!cbeHolderName || cbeHolderName.trim().length < 2) {
        setErrorMsg("Account holder name is required for CBE withdrawal.");
        return;
      }
    }

    // Open PIN verification modal
    setPin("");
    setPinError(null);
    setShowPinModal(true);
  };

  // Step 2: Real Production PIN Verification against credentials
  const handleConfirmWithdrawWithPin = async () => {
    setPinError(null);
    if (!pin || pin.length < 6) {
      setPinError("Enter your 6-digit security PIN.");
      return;
    }

    setVerifyingPin(true);
    try {
      let isValid = false;

      // 1. Verify against local secure key hash
      const hasPin = await hasPinStored();
      if (hasPin) {
        isValid = await verifyPin(pin);
      }

      // 2. If local check fails or wasn't set, verify against identity login endpoint
      if (!isValid && user?.msisdn) {
        try {
          await apiFetch("/identity/login", {
            method: "POST",
            body: JSON.stringify({ msisdn: user.msisdn, pin }),
          });
          isValid = true;
        } catch {
          isValid = false;
        }
      }

      if (!isValid) {
        setPinError("Incorrect Security PIN. Please enter your valid 6-digit account PIN.");
        setVerifyingPin(false);
        return;
      }

      // PIN is authenticated! Close modal and execute withdrawal
      setShowPinModal(false);
      await executeWithdrawal();
    } catch (e: any) {
      setPinError("Failed to verify PIN. Check your connection and try again.");
    } finally {
      setVerifyingPin(false);
    }
  };

  const executeWithdrawal = async () => {
    let destAccount = "";
    if (method === "TELEBIRR") {
      destAccount = toFullMsisdn(telebirrMsisdn);
    } else {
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

      const record: PayoutRecord = res?.data || {
        payout_id: "PO-" + generateCaptureKey().slice(0, 8).toUpperCase(),
        method,
        destination_account: destAccount,
        account_holder_name: cbeHolderName,
        amount_minor: Math.round(parsedAmount * 100),
        status: "PENDING",
        created_at: new Date().toISOString(),
      };

      await savePayoutRecord(record);
      queryClient.invalidateQueries({ queryKey: ["agent-withdrawals"] });
      queryClient.invalidateQueries({ queryKey: ["agent-float"] });
      setPayoutResult(record);
    } catch (e: any) {
      setErrorMsg(e?.message || "Failed to process withdrawal request. Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        queryClient.refetchQueries({ queryKey: ["agent-float"] }),
        queryClient.refetchQueries({ queryKey: ["agent-withdrawals"] }),
      ]);
    } catch {
      // Non-fatal
    } finally {
      setRefreshing(false);
    }
  };

  const pendingCount = payoutHistory.filter((p) => p.status === "PENDING").length;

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
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={["#173B8F"]}
            tintColor="#173B8F"
          />
        }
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

        {/* Navigation Tabs (Request Payout vs History & Pending) */}
        <View style={styles.tabContainer}>
          <TouchableOpacity
            style={[styles.tabBtn, activeTab === "FORM" && styles.tabBtnActive]}
            onPress={() => {
              setActiveTab("FORM");
              setPayoutResult(null);
            }}
          >
            <Text style={[styles.tabText, activeTab === "FORM" && styles.tabTextActive]}>
              Request Payout
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabBtn, activeTab === "HISTORY" && styles.tabBtnActive]}
            onPress={() => setActiveTab("HISTORY")}
          >
            <Text style={[styles.tabText, activeTab === "HISTORY" && styles.tabTextActive]}>
              Pending & History {pendingCount > 0 ? `(${pendingCount})` : ""}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Global Error Banner */}
        {errorMsg ? (
          <View style={styles.errorBox}>
            <HugeiconsIcon icon={Alert01Icon} size={16} color="#DC2626" />
            <Text style={styles.errorBoxText}>{errorMsg}</Text>
          </View>
        ) : null}

        {/* TAB 1: FORM & SUCCESS VIEW */}
        {activeTab === "FORM" && (
          payoutResult ? (
            <View style={styles.successCard}>
              <View style={styles.successIconBg}>
                <HugeiconsIcon icon={CheckmarkCircle02Icon} size={40} color="#10B981" />
              </View>

              <Text style={styles.successTitle}>Withdrawal Requested!</Text>
              <Text style={styles.successSubtitle}>
                Your request to payout <Text style={{ fontWeight: "800", color: "#0F172A" }}>{(payoutResult.amount_minor / 100).toFixed(2)} ETB</Text> via <Text style={{ fontWeight: "800", color: "#173B8F" }}>{payoutResult.method}</Text> has been verified and submitted.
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

              <View style={{ flexDirection: "row", gap: 10, width: "100%" }}>
                <TouchableOpacity
                  style={[styles.btn, { flex: 1, backgroundColor: "#F1F5F9" }]}
                  onPress={() => setActiveTab("HISTORY")}
                >
                  <Text style={[styles.btnText, { color: "#173B8F" }]}>View Pending List</Text>
                </TouchableOpacity>

                <TouchableOpacity style={[styles.btn, { flex: 1 }]} onPress={() => router.back()}>
                  <Text style={styles.btnText}>Done</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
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
                onPress={handleInitiateWithdraw}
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
          )
        )}

        {/* TAB 2: PENDING & PAYOUT HISTORY */}
        {activeTab === "HISTORY" && (
          <View style={styles.historyContainer}>
            {historyLoading ? (
              <ActivityIndicator size="large" color="#173B8F" style={{ marginTop: 20 }} />
            ) : payoutHistory.length === 0 ? (
              <View style={styles.emptyHistoryCard}>
                <HugeiconsIcon icon={Calendar03Icon} size={36} color="#94A3B8" />
                <Text style={styles.emptyHistoryTitle}>No Payout History</Text>
                <Text style={styles.emptyHistorySubtitle}>
                  Submitted withdrawal requests will be tracked here.
                </Text>
              </View>
            ) : (
              payoutHistory.map((item) => {
                const isPending = item.status === "PENDING";
                const isTelebirr = item.method === "TELEBIRR";
                const IconComp = isTelebirr ? SmartPhone01Icon : Building01Icon;

                return (
                  <View key={item.payout_id} style={styles.historyCard}>
                    <View style={styles.historyHeader}>
                      <View style={styles.historyHeaderLeft}>
                        <View
                          style={[
                            styles.historyIconBg,
                            { backgroundColor: isTelebirr ? "#EFF6FF" : "#FFF7ED" },
                          ]}
                        >
                          <HugeiconsIcon
                            icon={IconComp}
                            size={18}
                            color={isTelebirr ? "#173B8F" : "#D97706"}
                          />
                        </View>
                        <View>
                          <Text style={styles.historyTitle}>
                            Payout via {item.method}
                          </Text>
                          <Text style={styles.historyDate}>
                            Ref: {item.payout_id?.slice(0, 14)}
                          </Text>
                        </View>
                      </View>

                      <View
                        style={[
                          styles.historyStatusBadge,
                          {
                            backgroundColor: isPending ? "#FFF7ED" : "#ECFDF5",
                            borderColor: isPending ? "#FED7AA" : "#A7F3D0",
                          },
                        ]}
                      >
                        <HugeiconsIcon
                          icon={isPending ? Calendar03Icon : TickDouble01Icon}
                          size={11}
                          color={isPending ? "#D97706" : "#059669"}
                        />
                        <Text
                          style={[
                            styles.historyStatusText,
                            { color: isPending ? "#D97706" : "#059669" },
                          ]}
                        >
                          {isPending ? "PENDING SETTLEMENT" : "SETTLED"}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.historyBody}>
                      <View style={styles.historyDetailRow}>
                        <Text style={styles.historyDetailKey}>Destination Account:</Text>
                        <Text style={styles.historyDetailVal}>{item.destination_account}</Text>
                      </View>

                      {item.account_holder_name ? (
                        <View style={styles.historyDetailRow}>
                          <Text style={styles.historyDetailKey}>Holder Name:</Text>
                          <Text style={styles.historyDetailVal}>{item.account_holder_name}</Text>
                        </View>
                      ) : null}

                      <View style={styles.historyDetailRow}>
                        <Text style={styles.historyDetailKey}>Amount:</Text>
                        <Text style={styles.historyAmountVal}>
                          {(item.amount_minor / 100).toLocaleString("en-US", { minimumFractionDigits: 2 })} ETB
                        </Text>
                      </View>
                    </View>
                  </View>
                );
              })
            )}
          </View>
        )}
      </ScrollView>

      {/* SECURITY PIN AUTHORIZATION MODAL */}
      <Modal
        visible={showPinModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowPinModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeaderRow}>
              <View style={styles.shieldIconBg}>
                <HugeiconsIcon icon={Shield01Icon} size={22} color="#173B8F" />
              </View>

              <TouchableOpacity
                onPress={() => setShowPinModal(false)}
                style={styles.modalCloseBtn}
              >
                <HugeiconsIcon icon={Cancel01Icon} size={18} color="#64748B" />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalTitle}>Authorize Withdrawal</Text>
            <Text style={styles.modalSubtitle}>
              Enter your 6-digit Security PIN to confirm payout of{" "}
              <Text style={{ fontWeight: "800", color: "#173B8F" }}>
                {parsedAmount.toFixed(2)} ETB
              </Text>{" "}
              via {method}.
            </Text>

            {pinError ? (
              <View style={styles.modalErrorBox}>
                <HugeiconsIcon icon={Alert01Icon} size={14} color="#DC2626" />
                <Text style={styles.modalErrorText}>{pinError}</Text>
              </View>
            ) : null}

            <View style={styles.pinInputWrap}>
              <TextInput
                style={styles.pinTextInput}
                value={pin}
                onChangeText={(txt) => {
                  setPin(txt);
                  if (pinError) setPinError(null);
                }}
                placeholder="••••••"
                placeholderTextColor="#94A3B8"
                keyboardType="number-pad"
                secureTextEntry={true}
                maxLength={6}
                autoFocus={true}
              />
            </View>

            <View style={styles.modalActionsRow}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setShowPinModal(false)}
                disabled={verifyingPin}
              >
                <Text style={styles.modalCancelBtnText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalConfirmBtn, verifyingPin && styles.btnDisabled]}
                onPress={handleConfirmWithdrawWithPin}
                disabled={verifyingPin}
              >
                {verifyingPin ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.modalConfirmBtnText}>Confirm & Withdraw</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
    marginBottom: 12,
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

  tabContainer: {
    flexDirection: "row",
    backgroundColor: "#E2E8F0",
    borderRadius: 14,
    padding: 3,
    marginBottom: 14,
  },

  tabBtn: {
    flex: 1,
    paddingVertical: 9,
    alignItems: "center",
    borderRadius: 12,
  },

  tabBtnActive: {
    backgroundColor: "#FFFFFF",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },

  tabText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#64748B",
  },

  tabTextActive: {
    color: "#173B8F",
    fontWeight: "800",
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

  /* HISTORY LIST STYLES */
  historyContainer: {
    gap: 12,
  },

  emptyHistoryCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 30,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },

  emptyHistoryTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#0F172A",
    marginTop: 10,
  },

  emptyHistorySubtitle: {
    fontSize: 11,
    color: "#64748B",
    textAlign: "center",
    marginTop: 4,
  },

  historyCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2,
  },

  historyHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },

  historyHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },

  historyIconBg: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },

  historyTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: "#0F172A",
  },

  historyDate: {
    fontSize: 10,
    color: "#64748B",
    marginTop: 1,
  },

  historyStatusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },

  historyStatusText: {
    fontSize: 9,
    fontWeight: "800",
  },

  historyBody: {
    backgroundColor: "#F8FAFC",
    borderRadius: 12,
    padding: 10,
    gap: 6,
  },

  historyDetailRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  historyDetailKey: {
    fontSize: 11,
    color: "#64748B",
    fontWeight: "600",
  },

  historyDetailVal: {
    fontSize: 11,
    fontWeight: "700",
    color: "#0F172A",
  },

  historyAmountVal: {
    fontSize: 13,
    fontWeight: "800",
    color: "#173B8F",
  },

  /* MODAL STYLES */
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.6)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },

  modalContainer: {
    width: "100%",
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 22,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 8,
  },

  modalHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },

  shieldIconBg: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "#EFF6FF",
    alignItems: "center",
    justifyContent: "center",
  },

  modalCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },

  modalTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0F172A",
  },

  modalSubtitle: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 4,
    lineHeight: 18,
  },

  modalErrorBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
    borderRadius: 10,
    padding: 10,
    gap: 6,
    marginTop: 12,
  },

  modalErrorText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#DC2626",
    flex: 1,
  },

  pinInputWrap: {
    marginVertical: 18,
  },

  pinTextInput: {
    height: 54,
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

  modalActionsRow: {
    flexDirection: "row",
    gap: 10,
  },

  modalCancelBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },

  modalCancelBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#64748B",
  },

  modalConfirmBtn: {
    flex: 1.5,
    height: 46,
    borderRadius: 12,
    backgroundColor: "#173B8F",
    alignItems: "center",
    justifyContent: "center",
  },

  modalConfirmBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#FFFFFF",
  },
});
