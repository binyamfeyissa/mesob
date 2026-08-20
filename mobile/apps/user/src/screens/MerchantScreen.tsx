import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import QRCode from "react-native-qrcode-svg";
import { SafeAreaView } from "react-native-safe-area-context";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { HugeiconsIcon } from "@hugeicons/react-native";
import {
  Add01Icon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  Building01Icon,
  CheckmarkCircle02Icon,
  Coins01Icon,
  LockIcon,
  Shield01Icon,
  SmartPhone01Icon,
  Store01Icon,
  Wallet02Icon,
} from "@hugeicons/core-free-icons";

import { apiFetch } from "../../../../src/api/client";
import { useAuthStore } from "../../../../src/lib/authStore";
import { generateCaptureKey } from "../../../../src/sync/idempotency";
import { verifyPin } from "../../../../src/utils/pin";
import { useNav } from "../navigation/NavContext";

type DepositChannel = "telebirr" | "cbe" | "agent" | null;

interface BalanceResponse {
  data: { account_id: string; balance_minor: number; currency: string; as_of: string };
}

export function MerchantScreen() {
  const { goBack } = useNav();
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  const [channel, setChannel] = useState<DepositChannel>(null);
  const [sourceNumber, setSourceNumber] = useState("");
  const [amountETB, setAmountETB] = useState("");
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);

  // Fetch Current Balance
  const { data: balanceData } = useQuery<BalanceResponse>({
    queryKey: ["balance", user?.walletAccountId],
    queryFn: () => apiFetch(`/ledger/accounts/${user?.walletAccountId}/balance`),
    enabled: !!user?.walletAccountId,
  });

  const balanceMinor = balanceData?.data?.balance_minor ?? 0;
  const formattedBalance = (balanceMinor / 100).toLocaleString("en-ET", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const handleOpenChannel = (selected: DepositChannel) => {
    setChannel(selected);
    setSourceNumber("");
    setAmountETB("");
    setPin("");
  };

  const handleDeposit = async () => {
    const amount = parseFloat(amountETB);
    if (!sourceNumber.trim()) {
      Alert.alert(
        "Account Required",
        channel === "telebirr"
          ? "Please enter your Telebirr phone number."
          : channel === "cbe"
          ? "Please enter your CBE account number."
          : "Please enter Agent / Merchant Code."
      );
      return;
    }

    if (isNaN(amount) || amount <= 0) {
      Alert.alert("Invalid Amount", "Please enter a valid deposit amount.");
      return;
    }

    if (!pin || pin.length < 4) {
      Alert.alert("Security PIN Required", "Please enter your 4-digit security PIN.");
      return;
    }

    const pinOk = await verifyPin(pin);
    if (!pinOk) {
      Alert.alert("Incorrect PIN", "The security PIN you entered is incorrect. Please try again.");
      return;
    }

    setLoading(true);
    const idemKey = generateCaptureKey();

    try {
      const res = await apiFetch<{ data: { transaction_id?: string; receipt_ref?: string; status?: string } }>(
        "/payments/merchant",
        {
          method: "POST",
          headers: { "Idempotency-Key": idemKey },
          body: JSON.stringify({
            merchant_id: sourceNumber.trim(),
            amount_minor: Math.round(amount * 100),
            idempotency_key: idemKey,
          }),
        }
      );

      queryClient.invalidateQueries({ queryKey: ["balance"] });

      Alert.alert(
        "Deposit Successful!",
        `ETB ${amount.toLocaleString("en-US")} added to your wallet via ${
          channel === "telebirr" ? "Telebirr" : channel === "cbe" ? "CBE Bank" : "Agent/Merchant"
        }.\n\nReceipt Reference: ${
          res?.data?.receipt_ref || res?.data?.transaction_id || "RCPT-OK"
        }`
      );

      setChannel(null);
    } catch (e: any) {
      Alert.alert("Deposit Failed", e?.message || "Could not complete your deposit request.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          style={({ pressed }) => [styles.backBtn, pressed && styles.actionPressed]}
          onPress={goBack}
          hitSlop={8}
        >
          <HugeiconsIcon icon={ArrowLeft01Icon} size={22} color="#111827" />
        </Pressable>

        <View style={styles.headerTitleWrap}>
          <Text style={styles.headerEyebrow}>WALLET DEPOSIT</Text>
          <Text style={styles.headerTitle}>Add Money</Text>
        </View>

        <View style={styles.backBtnPlaceholder} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Hero Card */}
        <View style={styles.heroCard}>
          {/* Background Watermark Image */}
          <Image
            source={require("../../assets/images/mesob icon for light background.png")}
            style={styles.heroWatermark}
            resizeMode="contain"
          />

          <View style={styles.heroTop}>
            <View style={styles.heroBadge}>
              <View style={styles.badgeDot} />
              <Text style={styles.badgeText}>INSTANT DEPOSIT</Text>
            </View>

            <View style={styles.balanceChip}>
              <Text style={styles.balanceChipLabel}>Balance:</Text>
              <Text style={styles.balanceChipVal}>ETB {formattedBalance}</Text>
            </View>
          </View>

          <Text style={styles.heroTitle}>Add Money to Wallet</Text>
          <Text style={styles.heroDescription}>
            Top up your balance instantly using Telebirr, CBE Bank transfer, or Mesob Authorized Agents.
          </Text>
        </View>

        {/* Section Title */}
        <Text style={styles.sectionTitle}>SELECT TOP-UP CHANNEL</Text>

        {/* Channel 1: Telebirr Direct Deposit */}
        <Pressable
          style={[styles.channelCardTelebirr, { opacity: 0.6 }]}
          disabled={true}
        >
          <Image
            source={require("../../assets/images/mesob_safe.png")}
            style={styles.cardWatermark}
            resizeMode="contain"
          />

          <View style={styles.channelHeader}>
            <View style={styles.telebirrIconWrap}>
              <HugeiconsIcon icon={SmartPhone01Icon} size={24} color="#0284C7" />
            </View>

            <View style={styles.channelTextWrap}>
              <View style={styles.titleRow}>
                <Text style={styles.telebirrTitle}>Telebirr Direct Deposit</Text>
                <View style={[styles.instantTag, { backgroundColor: "#F3F4F6", borderColor: "#D1D5DB" }]}>
                  <Text style={[styles.instantTagText, { color: "#6B7280" }]}>COMING SOON</Text>
                </View>
              </View>

              <Text style={styles.telebirrSubtitle}>
                Top up directly from your Telebirr wallet
              </Text>

              <View style={styles.featuresRow}>
                <View style={styles.featureBadge}>
                  <Text style={styles.featureBadgeText}>⚡ Real-Time Credit</Text>
                </View>
                <View style={styles.featureBadge}>
                  <Text style={styles.featureBadgeText}>• 0% Top-Up Fee</Text>
                </View>
              </View>
            </View>
          </View>
        </Pressable>

        {/* Channel 2: CBE Bank Top Up */}
        <Pressable
          style={[styles.channelCardCBE, { opacity: 0.6 }]}
          disabled={true}
        >
          <Image
            source={require("../../assets/images/mesob_globe.png")}
            style={styles.cardWatermark}
            resizeMode="contain"
          />

          <View style={styles.channelHeader}>
            <View style={styles.cbeIconWrap}>
              <HugeiconsIcon icon={Building01Icon} size={24} color="#7E22CE" />
            </View>

            <View style={styles.channelTextWrap}>
              <View style={styles.titleRow}>
                <Text style={styles.cbeTitle}>Commercial Bank of Ethiopia</Text>
                <View style={[styles.cbeTag, { backgroundColor: "#F3F4F6", borderColor: "#D1D5DB" }]}>
                  <Text style={[styles.cbeTagText, { color: "#6B7280" }]}>COMING SOON</Text>
                </View>
              </View>

              <Text style={styles.cbeSubtitle}>
                Deposit via CBE Birr or CBE Account Transfer
              </Text>

              <View style={styles.featuresRow}>
                <View style={styles.featureBadgeCBE}>
                  <Text style={styles.featureBadgeTextCBE}>🏦 Bank Top Up</Text>
                </View>
                <View style={styles.featureBadgeCBE}>
                  <Text style={styles.featureBadgeTextCBE}>• NBE Verified</Text>
                </View>
              </View>
            </View>
          </View>
        </Pressable>

        {/* Channel 3: Agent / Merchant Pay */}
        <Pressable
          style={({ pressed }) => [styles.channelCardAgent, pressed && styles.actionPressed]}
          onPress={() => handleOpenChannel("agent")}
        >
          <View style={styles.channelHeader}>
            <View style={styles.agentIconWrap}>
              <HugeiconsIcon icon={Store01Icon} size={24} color="#2453C5" />
            </View>

            <View style={styles.channelTextWrap}>
              <View style={styles.titleRow}>
                <Text style={styles.agentTitle}>Authorized Agent / Merchant</Text>
                <View style={styles.agentTag}>
                  <Text style={styles.agentTagText}>AGENT</Text>
                </View>
              </View>

              <Text style={styles.agentSubtitle}>
                Deposit cash at any Mesob Agent or Merchant branch
              </Text>

              <View style={styles.featuresRow}>
                <View style={styles.featureBadgeAgent}>
                  <Text style={styles.featureBadgeTextAgent}>🏪 Cash Deposit</Text>
                </View>
              </View>
            </View>

            <View style={styles.agentArrowBtn}>
              <HugeiconsIcon icon={ArrowRight01Icon} size={18} color="#2453C5" />
            </View>
          </View>
        </Pressable>


      </ScrollView>

      {/* Deposit Form Modal */}
      <Modal
        visible={channel !== null}
        transparent
        animationType="slide"
        onRequestClose={() => !loading && setChannel(null)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => !loading && setChannel(null)}
          />

          <View style={styles.modalContent}>
            <View style={styles.modalHandle} />

            {/* Modal Header */}
            <View style={styles.modalHeader}>
              <View
                style={[
                  styles.modalIconWrap,
                  channel === "telebirr"
                    ? styles.modalIconTelebirr
                    : channel === "cbe"
                    ? styles.modalIconCBE
                    : styles.modalIconAgent,
                ]}
              >
                <HugeiconsIcon
                  icon={
                    channel === "telebirr"
                      ? SmartPhone01Icon
                      : channel === "cbe"
                      ? Building01Icon
                      : Store01Icon
                  }
                  size={24}
                  color={
                    channel === "telebirr"
                      ? "#0284C7"
                      : channel === "cbe"
                      ? "#7E22CE"
                      : "#2453C5"
                  }
                />
              </View>

              <View style={styles.modalHeaderTextWrap}>
                <Text style={styles.modalTitle}>
                  {channel === "telebirr"
                    ? "Telebirr Deposit"
                    : channel === "cbe"
                    ? "CBE Bank Top Up"
                    : "Visit an Agent"}
                </Text>
                <Text style={styles.modalSubtitle}>
                  {channel === "telebirr"
                    ? "Enter Telebirr phone number & amount"
                    : channel === "cbe"
                    ? "Enter CBE account number & amount"
                    : "Show this QR code to the agent to add money"}
                </Text>
              </View>
            </View>

            {/* Input Fields */}
            {channel === "agent" ? (
              <View style={{ alignItems: "center", paddingVertical: 24 }}>
                <QRCode
                  value={user?.msisdn || user?.walletAccountId || "unknown"}
                  size={200}
                  color="#111827"
                  backgroundColor="#FFFFFF"
                />
                <Text style={{ marginTop: 24, fontSize: 16, color: "#64748B", fontWeight: "500" }}>
                  Your Phone Number
                </Text>
                <Text style={{ marginTop: 4, fontSize: 24, color: "#111827", fontWeight: "700", letterSpacing: 1 }}>
                  {user?.msisdn || "unknown"}
                </Text>
              </View>
            ) : (
              <>
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>
                    {channel === "telebirr"
                      ? "TELEBIRR PHONE NUMBER"
                      : "CBE ACCOUNT NUMBER"}
                  </Text>
                  <TextInput
                    style={styles.input}
                    value={sourceNumber}
                    onChangeText={setSourceNumber}
                    placeholder={
                      channel === "telebirr"
                        ? "+251 911 223 344"
                        : "1000 1234 56789"
                    }
                    placeholderTextColor="#94A3B8"
                    keyboardType="phone-pad"
                    autoFocus
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>DEPOSIT AMOUNT (ETB)</Text>
                  <TextInput
                    style={styles.input}
                    value={amountETB}
                    onChangeText={setAmountETB}
                    placeholder="0.00"
                    placeholderTextColor="#94A3B8"
                    keyboardType="decimal-pad"
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>SECURITY PIN</Text>
                  <TextInput
                    style={styles.input}
                    value={pin}
                    onChangeText={setPin}
                    placeholder="••••"
                    placeholderTextColor="#94A3B8"
                    keyboardType="number-pad"
                    secureTextEntry
                    maxLength={6}
                  />
                </View>
              </>
            )}

            {/* Modal Actions */}
            <View style={styles.modalActions}>
              <Pressable
                style={({ pressed }) => [styles.modalCancelBtn, pressed && styles.actionPressed, { flex: channel === "agent" ? undefined : 1, width: channel === "agent" ? "100%" : undefined }]}
                onPress={() => setChannel(null)}
                disabled={loading}
              >
                <Text style={styles.modalCancelText}>{channel === "agent" ? "Done" : "Cancel"}</Text>
              </Pressable>

              {channel !== "agent" && (
                <Pressable
                  style={({ pressed }) => [
                    styles.modalSubmitBtn,
                    channel === "telebirr"
                      ? styles.submitTelebirr
                      : styles.submitCBE,
                    loading && styles.submitDisabled,
                    pressed && !loading && styles.actionPressed,
                  ]}
                  onPress={handleDeposit}
                  disabled={loading}
                >
                  {loading ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <>
                      <HugeiconsIcon icon={Add01Icon} size={18} color="#FFFFFF" strokeWidth={2.5} />
                      <Text style={styles.modalSubmitText}>Confirm Deposit</Text>
                    </>
                  )}
                </Pressable>
              )}
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },

  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 40,
  },

  /* Header */
  header: {
    height: 60,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#F7F8FA",
    alignItems: "center",
    justifyContent: "center",
  },
  backBtnPlaceholder: {
    width: 40,
  },
  headerTitleWrap: {
    alignItems: "center",
  },
  headerEyebrow: {
    fontSize: 8,
    fontWeight: "800",
    letterSpacing: 1,
    color: "#94A3B8",
    marginBottom: 1,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#111827",
  },

  /* Hero Card */
  heroCard: {
    position: "relative",
    overflow: "hidden",
    backgroundColor: "#F4F7FF",
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: "#E7EEFC",
    marginBottom: 20,
  },
  heroWatermark: {
    position: "absolute",
    right: -30,
    bottom: -30,
    width: 155,
    height: 155,
    opacity: 0.18,
    zIndex: 0,
    pointerEvents: "none",
  },
  heroTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
    zIndex: 1,
  },
  heroBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#EEF4FF",
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#DCE6FE",
  },
  badgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#2453C5",
    marginRight: 5,
  },
  badgeText: {
    fontSize: 9,
    fontWeight: "800",
    color: "#2453C5",
    letterSpacing: 0.6,
  },
  balanceChip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  balanceChipLabel: {
    fontSize: 9,
    color: "#64748B",
    marginRight: 4,
  },
  balanceChipVal: {
    fontSize: 10,
    fontWeight: "800",
    color: "#1E293B",
  },
  heroTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#1E293B",
    zIndex: 1,
  },
  heroDescription: {
    fontSize: 11,
    lineHeight: 16,
    color: "#64748B",
    marginTop: 4,
    zIndex: 1,
  },

  /* Section Title */
  sectionTitle: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.8,
    color: "#94A3B8",
    marginBottom: 10,
    marginLeft: 2,
  },

  /* Telebirr Card */
  channelCardTelebirr: {
    position: "relative",
    overflow: "hidden",
    backgroundColor: "#F0F9FF",
    borderRadius: 24,
    padding: 16,
    borderWidth: 1.5,
    borderColor: "#BAE6FD",
    marginBottom: 14,
    shadowColor: "#0284C7",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  cardWatermark: {
    position: "absolute",
    right: -20,
    bottom: -20,
    width: 120,
    height: 120,
    opacity: 0.15,
    zIndex: 0,
    pointerEvents: "none",
  },
  channelHeader: {
    flexDirection: "row",
    alignItems: "center",
    zIndex: 1,
  },
  telebirrIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
    borderWidth: 1,
    borderColor: "#E0F2FE",
  },
  channelTextWrap: {
    flex: 1,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  telebirrTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#0369A1",
  },
  instantTag: {
    backgroundColor: "#0284C7",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
  },
  instantTagText: {
    fontSize: 8,
    fontWeight: "800",
    color: "#FFFFFF",
  },
  telebirrSubtitle: {
    fontSize: 10,
    color: "#0369A1",
    marginTop: 2,
    opacity: 0.85,
  },
  featuresRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 6,
  },
  featureBadge: {
    backgroundColor: "#E0F2FE",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
  },
  featureBadgeText: {
    fontSize: 9,
    fontWeight: "750",
    color: "#0284C7",
  },
  telebirrArrowBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 8,
  },

  /* CBE Card */
  channelCardCBE: {
    position: "relative",
    overflow: "hidden",
    backgroundColor: "#FAF5FF",
    borderRadius: 24,
    padding: 16,
    borderWidth: 1.5,
    borderColor: "#E9D5FF",
    marginBottom: 14,
    shadowColor: "#7E22CE",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  cbeIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
    borderWidth: 1,
    borderColor: "#F3E8FF",
  },
  cbeTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#6B21A8",
  },
  cbeTag: {
    backgroundColor: "#7E22CE",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
  },
  cbeTagText: {
    fontSize: 8,
    fontWeight: "800",
    color: "#FFFFFF",
  },
  cbeSubtitle: {
    fontSize: 10,
    color: "#6B21A8",
    marginTop: 2,
    opacity: 0.85,
  },
  featureBadgeCBE: {
    backgroundColor: "#F3E8FF",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
  },
  featureBadgeTextCBE: {
    fontSize: 9,
    fontWeight: "750",
    color: "#7E22CE",
  },
  cbeArrowBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 8,
  },

  /* Agent Card */
  channelCardAgent: {
    backgroundColor: "#F4F7FF",
    borderRadius: 24,
    padding: 16,
    borderWidth: 1.5,
    borderColor: "#E7EEFC",
    marginBottom: 18,
  },
  agentIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  agentTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#1E293B",
  },
  agentTag: {
    backgroundColor: "#2453C5",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
  },
  agentTagText: {
    fontSize: 8,
    fontWeight: "800",
    color: "#FFFFFF",
  },
  agentSubtitle: {
    fontSize: 10,
    color: "#64748B",
    marginTop: 2,
  },
  featureBadgeAgent: {
    backgroundColor: "#EEF4FF",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
  },
  featureBadgeTextAgent: {
    fontSize: 9,
    fontWeight: "750",
    color: "#2453C5",
  },
  agentArrowBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 8,
  },

  /* Modal */
  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(15,23,42,0.48)",
  },
  modalContent: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 27,
    borderTopRightRadius: 27,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: Platform.OS === "ios" ? 34 : 22,
  },
  modalHandle: {
    alignSelf: "center",
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#CBD5E1",
    marginBottom: 16,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 18,
  },
  modalIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  modalIconTelebirr: {
    backgroundColor: "#E0F2FE",
  },
  modalIconCBE: {
    backgroundColor: "#F3E8FF",
  },
  modalIconAgent: {
    backgroundColor: "#EEF4FF",
  },
  modalHeaderTextWrap: {
    flex: 1,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: "#1E293B",
  },
  modalSubtitle: {
    fontSize: 10,
    color: "#64748B",
    marginTop: 2,
  },

  inputGroup: {
    marginBottom: 14,
  },
  inputLabel: {
    fontSize: 8,
    fontWeight: "800",
    letterSpacing: 0.7,
    color: "#94A3B8",
    marginBottom: 6,
  },
  input: {
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#DDE4EC",
    backgroundColor: "#F8FAFC",
    paddingHorizontal: 14,
    fontSize: 14,
    color: "#111827",
  },

  modalActions: {
    flexDirection: "row",
    gap: 9,
    marginTop: 18,
  },
  modalCancelBtn: {
    flex: 0.8,
    height: 48,
    borderRadius: 14,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },
  modalCancelText: {
    fontSize: 12,
    fontWeight: "750",
    color: "#475569",
  },
  modalSubmitBtn: {
    flex: 1.4,
    height: 48,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  submitTelebirr: {
    backgroundColor: "#0284C7",
  },
  submitCBE: {
    backgroundColor: "#7E22CE",
  },
  submitAgent: {
    backgroundColor: "#2453C5",
  },
  submitDisabled: {
    opacity: 0.65,
  },
  modalSubmitText: {
    fontSize: 12,
    fontWeight: "800",
    color: "#FFFFFF",
  },

  actionPressed: {
    opacity: 0.75,
    transform: [{ scale: 0.985 }],
  },
});
