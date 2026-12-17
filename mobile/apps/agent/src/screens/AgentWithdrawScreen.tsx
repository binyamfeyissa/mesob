/**
 * Agent earnings withdrawal — Kinetik Phase 3. SegmentBar tabs,
 * ChoiceCards payout method, PhoneField/FloatField, MoneyField,
 * PIN authorization in a PopDialog with PinPad, history Timeline.
 * API calls, PIN verification order and payout storage preserved exactly.
 * Available earnings come only from pending_settlement_minor (no fake
 * default balance).
 */
import { useState } from "react";
import { Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import * as Clipboard from "expo-clipboard";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { CheckmarkCircle02Icon, Coins01Icon } from "@hugeicons/core-free-icons";
import { toFullMsisdn } from "../../../../src/components/PhoneInput";
import { apiFetch } from "../../../../src/api/client";
import { verifyPin, hasPinStored } from "../../../../src/utils/pin";
import { useAuthStore } from "../../../../src/lib/authStore";
import { getPayoutHistory, savePayoutRecord, type PayoutRecord } from "../../../../src/utils/payoutStorage";
import { generateCaptureKey } from "../../../../src/sync/idempotency";
import { useKinetikTheme } from "../../../../src/lib/kinetik/tokens/theme";
import { SegmentBar } from "../../../../src/components/kinetik/segment-bar";
import { ChoiceCards } from "../../../../src/components/kinetik/choice-cards";
import { FloatField } from "../../../../src/components/kinetik/float-field";
import { MoneyField } from "../../../../src/components/kinetik/money-field";
import { StatusButton, type ButtonStatus } from "../../../../src/components/kinetik/status-button";
import { NoticeBar } from "../../../../src/components/kinetik/notice-bar";
import { EmptyState } from "../../../../src/components/kinetik/empty-state";
import { Timeline } from "../../../../src/components/kinetik/timeline";
import { PopDialog } from "../../../../src/components/kinetik/pop-dialog";
import { CopyChip } from "../../../../src/components/kinetik/copy-chip";
import { Skeleton, SkeletonGroup } from "../../../../src/components/kinetik/skeleton-sweep";
import {
  Card, Header, PhoneField, PinDots, PinPad, Screen, StatusPill,
  formatETB, isValidEthiopianMobile, useToast,
} from "../../../../src/components/mesob";
import { useT } from "../../../../src/i18n";

type PayoutMethod = "TELEBIRR" | "CBE";
type ViewTab = "FORM" | "HISTORY";

interface FloatData {
  pending_settlement_minor?: number;
  float_minor?: number;
}

export function AgentWithdrawScreen() {
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const { colors } = useKinetikTheme();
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
        const res = await apiFetch<{ data?: PayoutRecord[] }>("/agent/withdrawals");
        const serverData: PayoutRecord[] = Array.isArray(res?.data) ? res.data : [];
        const localData = await getPayoutHistory();
        const map = new Map<string, PayoutRecord>();
        for (const item of [...serverData, ...localData]) {
          if (item?.payout_id && !map.has(item.payout_id)) {
            map.set(item.payout_id, item);
          }
        }
        return { data: Array.from(map.values()) };
      } catch {
        const localData = await getPayoutHistory();
        return { data: localData };
      }
    },
  });

  const payoutHistory = withdrawalsResponse?.data ?? [];
  const availableMinor = floatResponse?.data?.pending_settlement_minor ?? 0;

  const [activeTab, setActiveTab] = useState<ViewTab>("FORM");
  const [method, setMethod] = useState<PayoutMethod>("TELEBIRR");
  const [telebirrNational, setTelebirrNational] = useState("");
  const [cbeAccount, setCbeAccount] = useState("");
  const [cbeHolderName, setCbeHolderName] = useState("");
  const [amountMinor, setAmountMinor] = useState(0);
  const [submitStatus, setSubmitStatus] = useState<ButtonStatus>("idle");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [payoutResult, setPayoutResult] = useState<PayoutRecord | null>(null);
  const [showPinDialog, setShowPinDialog] = useState(false);
  const [pin, setPin] = useState("");
  const [pinError, setPinError] = useState<string | null>(null);
  const [verifyingPin, setVerifyingPin] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const pendingCount = payoutHistory.filter((p) => p.status === "PENDING").length;

  const fail = (msg: string) => {
    setErrorMsg(msg);
    toast.show({ title: t("agent.withdrawTitle"), description: msg, tone: "danger" });
  };

  const handleInitiateWithdraw = () => {
    setErrorMsg(null);
    if (amountMinor <= 0) { fail(t("agent.withdrawAmountInvalid")); return; }
    if (amountMinor > availableMinor) {
      fail(t("agent.withdrawAmountExceeds", { amount: formatETB(availableMinor) }));
      return;
    }
    if (method === "TELEBIRR") {
      if (!isValidEthiopianMobile(telebirrNational)) {
        fail(t("agent.withdrawTelebirrRequired"));
        return;
      }
    } else {
      if (!cbeAccount || cbeAccount.trim().length < 10) {
        fail(t("agent.withdrawCbeAccountRequired"));
        return;
      }
      if (!cbeHolderName || cbeHolderName.trim().length < 2) {
        fail(t("agent.withdrawHolderRequired"));
        return;
      }
    }
    setPin("");
    setPinError(null);
    setShowPinDialog(true);
  };

  const handleConfirmWithdrawWithPin = async () => {
    setPinError(null);
    if (!pin || pin.length < 6) {
      setPinError(t("agent.withdrawPinRequired"));
      return;
    }
    setVerifyingPin(true);
    try {
      let isValid = false;
      const hasPin = await hasPinStored();
      if (hasPin) {
        isValid = await verifyPin(pin);
      }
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
        setPinError(t("agent.withdrawPinIncorrect"));
        setPin("");
        toast.show({ title: t("agent.withdrawAuthorize"), description: t("agent.withdrawPinIncorrect"), tone: "danger" });
        return;
      }
      setShowPinDialog(false);
      await executeWithdrawal();
    } catch {
      setPinError(t("agent.withdrawPinVerifyFailed"));
    } finally {
      setVerifyingPin(false);
    }
  };

  const executeWithdrawal = async () => {
    const destAccount = method === "TELEBIRR" ? toFullMsisdn(telebirrNational) : cbeAccount.trim();
    setSubmitStatus("loading");
    try {
      const res = await apiFetch<{ data?: PayoutRecord }>("/agent/withdraw", {
        method: "POST",
        body: JSON.stringify({
          method,
          destination_account: destAccount,
          account_holder_name: method === "CBE" ? cbeHolderName.trim() : undefined,
          amount_minor: amountMinor,
        }),
      });
      const record: PayoutRecord = res?.data || {
        payout_id: "PO-" + generateCaptureKey().slice(0, 8).toUpperCase(),
        method,
        destination_account: destAccount,
        account_holder_name: cbeHolderName,
        amount_minor: amountMinor,
        status: "PENDING",
        created_at: new Date().toISOString(),
      };
      await savePayoutRecord(record);
      queryClient.invalidateQueries({ queryKey: ["agent-withdrawals"] });
      queryClient.invalidateQueries({ queryKey: ["agent-float"] });
      setPayoutResult(record);
      setSubmitStatus("success");
      toast.show({
        title: t("agent.withdrawRequested"),
        description: t("agent.withdrawRequestedSub", {
          amount: formatETB(record.amount_minor),
          method: record.method,
        }),
        tone: "success",
      });
    } catch (e: unknown) {
      setSubmitStatus("error");
      fail(e instanceof Error && e.message ? e.message : t("agent.withdrawFailed"));
    } finally {
      setTimeout(() => setSubmitStatus("idle"), 1600);
    }
  };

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

  const onPinDigit = (d: string) => {
    if (verifyingPin || pin.length >= 6) return;
    setPin(pin + d);
    if (pinError) setPinError(null);
  };

  return (
    <Screen
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={handleRefresh}
          tintColor={colors.ember}
          colors={[colors.ember]}
        />
      }
    >
      <Header
        title={t("agent.withdrawTitle")}
        subtitle={t("agent.withdrawSub")}
        onBack={() => router.back()}
      />

      <Card style={styles.hero}>
        <View style={[styles.heroIcon, { backgroundColor: colors.emberSoft }]}>
          <HugeiconsIcon icon={Coins01Icon} size={22} color={colors.ember} strokeWidth={1.8} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.heroLabel, { color: colors.textMuted }]}>
            {t("agent.withdrawAvailable").toUpperCase()}
          </Text>
          {floatLoading ? (
            <SkeletonGroup accessibilityLabel={t("common.loading")}>
              <Skeleton width="45%" height={28} radius={8} />
            </SkeletonGroup>
          ) : (
            <Text style={[styles.heroAmount, { color: colors.text }]}>
              ETB {formatETB(availableMinor)}
            </Text>
          )}
        </View>
      </Card>

      <SegmentBar
        label={t("agent.withdrawTitle")}
        options={[
          { value: "FORM" as ViewTab, label: t("agent.withdrawRequest") },
          {
            value: "HISTORY" as ViewTab,
            label: pendingCount > 0
              ? t("agent.withdrawHistoryCount", { count: pendingCount })
              : t("agent.withdrawHistory"),
          },
        ]}
        value={activeTab}
        onChange={(v) => {
          setActiveTab(v);
          if (v === "FORM") setPayoutResult(null);
        }}
        style={styles.tabs}
      />

      {errorMsg ? <NoticeBar messages={[{ text: errorMsg }]} tone="neutral" style={styles.notice} /> : null}

      {activeTab === "FORM" ? (
        payoutResult ? (
          <Card>
            <View style={styles.successHead}>
              <HugeiconsIcon icon={CheckmarkCircle02Icon} size={48} color={colors.success} strokeWidth={1.6} />
              <Text style={[styles.cardTitle, { color: colors.text }]}>{t("agent.withdrawRequested")}</Text>
              <Text style={[styles.cardSub, { color: colors.textMuted, textAlign: "center" }]}>
                {t("agent.withdrawRequestedSub", {
                  amount: formatETB(payoutResult.amount_minor),
                  method: payoutResult.method,
                })}
              </Text>
            </View>
            <View style={styles.row}>
              <Text style={[styles.rowLabel, { color: colors.textMuted }]}>{t("agent.withdrawReference")}</Text>
              <CopyChip
                value={payoutResult.payout_id ?? ""}
                label={t("agent.withdrawCopyRef")}
                onCopy={(v) => Clipboard.setStringAsync(v)}
              />
            </View>
            <View style={styles.row}>
              <Text style={[styles.rowLabel, { color: colors.textMuted }]}>{t("agent.withdrawChannel")}</Text>
              <Text style={[styles.rowValue, { color: colors.text }]}>{payoutResult.method}</Text>
            </View>
            <View style={styles.row}>
              <Text style={[styles.rowLabel, { color: colors.textMuted }]}>{t("agent.withdrawAccountNumber")}</Text>
              <Text style={[styles.rowValue, { color: colors.text }]}>{payoutResult.destination_account}</Text>
            </View>
            {payoutResult.account_holder_name ? (
              <View style={styles.row}>
                <Text style={[styles.rowLabel, { color: colors.textMuted }]}>{t("agent.withdrawHolderName")}</Text>
                <Text style={[styles.rowValue, { color: colors.text }]}>{payoutResult.account_holder_name}</Text>
              </View>
            ) : null}
            <View style={styles.row}>
              <Text style={[styles.rowLabel, { color: colors.textMuted }]}>{t("agent.status")}</Text>
              <StatusPill
                label={payoutResult.status === "PENDING" ? t("agent.withdrawPendingSettlement") : payoutResult.status}
                tone={payoutResult.status === "PENDING" ? "warning" : "success"}
              />
            </View>
            <View style={styles.successActions}>
              <Pressable
                onPress={() => setActiveTab("HISTORY")}
                accessibilityRole="button"
                style={[styles.secondaryBtn, { backgroundColor: colors.surfaceSunken, borderColor: colors.border }]}
              >
                <Text style={[styles.secondaryText, { color: colors.ember }]}>
                  {t("agent.withdrawViewPending")}
                </Text>
              </Pressable>
              <View style={{ flex: 1 }}>
                <StatusButton status="idle" onPress={() => router.back()}>
                  {t("common.done")}
                </StatusButton>
              </View>
            </View>
          </Card>
        ) : (
          <Card>
            <Text style={[styles.label, { color: colors.textMuted }]}>{t("agent.withdrawMethod")}</Text>
            <ChoiceCards
              accessibilityLabel={t("agent.withdrawMethod")}
              options={[
                { value: "TELEBIRR", title: t("agent.withdrawTelebirr"), description: t("agent.withdrawTelebirrSub") },
                { value: "CBE", title: t("agent.withdrawCbe"), description: t("agent.withdrawCbeSub") },
              ]}
              value={method}
              onValueChange={(v) => {
                setMethod(v as PayoutMethod);
                setErrorMsg(null);
              }}
            />

            <View style={styles.fields}>
              {method === "TELEBIRR" ? (
                <PhoneField
                  label={t("agent.withdrawTelebirrPhone")}
                  value={telebirrNational}
                  onChangeText={(v) => { setTelebirrNational(v); if (errorMsg) setErrorMsg(null); }}
                />
              ) : (
                <>
                  <FloatField
                    label={t("agent.withdrawCbeAccount")}
                    value={cbeAccount}
                    onChangeText={(v) => { setCbeAccount(v); if (errorMsg) setErrorMsg(null); }}
                    keyboardType="number-pad"
                    maxLength={16}
                  />
                  <FloatField
                    label={t("agent.withdrawCbeHolder")}
                    value={cbeHolderName}
                    onChangeText={(v) => { setCbeHolderName(v); if (errorMsg) setErrorMsg(null); }}
                    autoCapitalize="words"
                  />
                </>
              )}

              <View>
                <View style={styles.amountHead}>
                  <Text style={[styles.label, { color: colors.textMuted, marginBottom: 0 }]}>
                    {t("agent.withdrawAmount")}
                  </Text>
                  <Pressable
                    onPress={() => setAmountMinor(availableMinor)}
                    accessibilityRole="button"
                    style={[styles.maxBtn, { backgroundColor: colors.emberSoft }]}
                  >
                    <Text style={[styles.maxText, { color: colors.ember }]}>{t("agent.withdrawMax")}</Text>
                  </Pressable>
                </View>
                <MoneyField
                  value={amountMinor}
                  onChangeValue={(v) => { setAmountMinor(v); if (errorMsg) setErrorMsg(null); }}
                  label={t("agent.withdrawAmount")}
                  currency="ETB "
                />
              </View>
            </View>

            <StatusButton
              status={submitStatus}
              onPress={handleInitiateWithdraw}
              successLabel={t("common.done")}
              errorLabel={t("common.retry")}
              style={styles.cta}
            >
              {t("agent.withdrawSubmit")}
            </StatusButton>
          </Card>
        )
      ) : null}

      {activeTab === "HISTORY" ? (
        historyLoading ? (
          <SkeletonGroup accessibilityLabel={t("common.loading")}>
            <Skeleton width="100%" height={120} radius={18} />
            <Skeleton width="100%" height={120} radius={18} style={{ marginTop: 12 }} />
          </SkeletonGroup>
        ) : payoutHistory.length === 0 ? (
          <EmptyState title={t("agent.withdrawNoHistory")} description={t("agent.withdrawNoHistorySub")} />
        ) : (
          <Timeline
            events={payoutHistory.map((item) => ({
              key: item.payout_id,
              title: t("agent.withdrawPayoutVia", { method: item.method }),
              time: item.created_at ? new Date(item.created_at).toLocaleString() : t("agent.withdrawRef", { ref: item.payout_id?.slice(0, 14) ?? "" }),
              description: [
                `ETB ${formatETB(item.amount_minor)}`,
                item.destination_account,
                item.account_holder_name ?? "",
                item.status === "PENDING" ? t("agent.withdrawPendingSettlement") : t("agent.withdrawSettled"),
              ].filter(Boolean).join(" · "),
              state: item.status === "PENDING" ? "current" as const : "done" as const,
              children: (
                <CopyChip
                  value={item.payout_id ?? ""}
                  label={t("agent.withdrawCopyRef")}
                  onCopy={(v) => Clipboard.setStringAsync(v)}
                />
              ),
            }))}
          />
        )
      ) : null}

      <PopDialog
        visible={showPinDialog}
        onClose={() => setShowPinDialog(false)}
        title={t("agent.withdrawAuthorize")}
        message={t("agent.withdrawAuthorizeSub", {
          amount: formatETB(amountMinor),
          method,
        })}
        actions={[
          { label: t("common.cancel"), onPress: () => setShowPinDialog(false) },
          {
            label: verifyingPin ? t("common.loading") : t("agent.withdrawConfirm"),
            tone: "primary",
            onPress: handleConfirmWithdrawWithPin,
          },
        ]}
      >
        {pinError ? (
          <Text style={[styles.pinError, { color: colors.danger }]}>{pinError}</Text>
        ) : null}
        <PinDots length={6} filled={pin.length} error={Boolean(pinError)} />
        <PinPad
          onDigit={onPinDigit}
          onDelete={() => setPin((p) => p.slice(0, -1))}
          deleteLabel={t("agent.loginDelete")}
          disabled={verifyingPin}
        />
      </PopDialog>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 14 },
  heroIcon: {
    width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center",
  },
  heroLabel: { fontSize: 10.5, fontWeight: "800", letterSpacing: 0.8 },
  heroAmount: { fontSize: 24, fontWeight: "800", marginTop: 3 },
  tabs: { marginBottom: 14 },
  notice: { marginBottom: 14 },
  label: { fontSize: 13, fontWeight: "700", marginBottom: 10 },
  fields: { gap: 16, marginTop: 18 },
  amountHead: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8,
  },
  maxBtn: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
  maxText: { fontSize: 11.5, fontWeight: "800" },
  cta: { marginTop: 20 },
  cardTitle: { fontSize: 18, fontWeight: "800" },
  cardSub: { fontSize: 12.5, marginTop: 4, lineHeight: 18 },
  successHead: { alignItems: "center", gap: 6, marginBottom: 14 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 6, gap: 12 },
  rowLabel: { fontSize: 13 },
  rowValue: { fontSize: 13.5, fontWeight: "800" },
  successActions: { flexDirection: "row", gap: 10, marginTop: 18, alignItems: "stretch" },
  secondaryBtn: {
    flex: 1, alignItems: "center", justifyContent: "center",
    borderRadius: 999, borderWidth: 1, paddingHorizontal: 14,
  },
  secondaryText: { fontSize: 13, fontWeight: "800" },
  pinError: { fontSize: 12.5, fontWeight: "700", textAlign: "center" },
});
