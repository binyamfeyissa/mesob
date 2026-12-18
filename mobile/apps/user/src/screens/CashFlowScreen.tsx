/**
 * Cash In / Cash Out — rethought as a Kinetik deck, not the old modal.
 * Step 1 Choice Cards (Telebirr / CBE / Agent), step 2 typed Money
 * Field + source/destination, step 3 PIN pad + Status Button.
 * Endpoints/payloads are the old app's (main 004599f): Cash In posts
 * /payments/merchant, Cash Out posts /payments/p2p. The p2p endpoint
 * does not exist on the backend yet — its error is shown honestly,
 * never a fake success. QR is Agent Cash Out only; Agent Cash In is
 * phone/code instructions. Confetti on real success only.
 */
import { useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import QRCode from "react-native-qrcode-svg";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { InformationCircleIcon } from "@hugeicons/core-free-icons";
import { apiFetch } from "../../../../src/api/client";
import { generateCaptureKey } from "../../../../src/sync/idempotency";
import { verifyPin } from "../../../../src/utils/pin";
import { useAuthStore } from "../../../../src/lib/authStore";
import { useNav } from "../navigation/NavContext";
import { ChoiceCards } from "../../../../src/components/kinetik/choice-cards";
import { MoneyField } from "../../../../src/components/kinetik/money-field";
import { StatusButton, type ButtonStatus } from "../../../../src/components/kinetik/status-button";
import { TipBubble } from "../../../../src/components/kinetik/tip-bubble";
import {
  Header, PaySuccessConfetti, PinDots, PinPad, PrimaryActionButton, Screen,
  formatETB, usePaySuccessConfetti, useToast,
} from "../../../../src/components/mesob";
import { TextField } from "../../../../src/features/payments/PaymentFlow";
import { useWalletBalance } from "../../../../src/features/wallet/BalanceCard";
import { useKinetikTheme } from "../../../../src/lib/kinetik/tokens/theme";
import { useT } from "../../../../src/i18n";

type Channel = "telebirr" | "cbe" | "agent";

export function CashFlowScreen({ mode }: { mode: "in" | "out" }) {
  const t = useT();
  const toast = useToast();
  const { colors } = useKinetikTheme();
  const { goBack } = useNav();
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const { balanceMinor, hasBalance } = useWalletBalance();
  const confetti = usePaySuccessConfetti();

  const [channel, setChannel] = useState<Channel>("agent");
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [account, setAccount] = useState("");
  const [accountName, setAccountName] = useState("");
  const [amountMinor, setAmountMinor] = useState(0);
  const [pin, setPin] = useState("");
  const [pinError, setPinError] = useState<string | undefined>();
  const [status, setStatus] = useState<ButtonStatus>("idle");
  const [tipOpen, setTipOpen] = useState(true);
  const idemRef = useRef<string | null>(null);

  const isIn = mode === "in";
  const title = t(isIn ? "cashIn" : "cashOut");
  const phone = user?.msisdn ? `+${user.msisdn.replace(/^\+/, "")}` : "";
  const amountError =
    !isIn && amountMinor > 0 && hasBalance && amountMinor > balanceMinor
      ? t("money.insufficient")
      : undefined;
  const detailsOk =
    account.trim().length > 0 &&
    amountMinor > 0 &&
    !amountError &&
    (isIn || channel !== "cbe" || accountName.trim().length > 0);

  const pickChannel = (v: string) => {
    setChannel(v as Channel);
    setAccount("");
    setAccountName("");
    setAmountMinor(0);
    setPin("");
    setStatus("idle");
  };

  const submit = async () => {
    if (status === "loading" || status === "success") return;
    if (!(await verifyPin(pin))) {
      setPinError(t("money.wrongPin"));
      setPin("");
      return;
    }
    setPinError(undefined);
    setStatus("loading");
    const idemKey = idemRef.current ?? generateCaptureKey();
    idemRef.current = idemKey;
    try {
      const res = isIn
        ? await apiFetch<{ data: { transaction_id?: string; receipt_ref?: string; status?: string } }>(
            "/payments/merchant",
            {
              method: "POST",
              headers: { "Idempotency-Key": idemKey },
              body: JSON.stringify({
                merchant_id: account.trim(),
                amount_minor: amountMinor,
                idempotency_key: idemKey,
              }),
            },
          )
        : await apiFetch<{ data: { transaction_id?: string; status?: string } }>(
            "/payments/p2p",
            {
              method: "POST",
              headers: { "Idempotency-Key": idemKey },
              body: JSON.stringify({
                to_msisdn: account.trim(),
                amount_minor: amountMinor,
                note: channel === "telebirr" ? "Withdrawal via Telebirr" : "Withdrawal via CBE Bank",
                idempotency_key: idemKey,
              }),
            },
          );
      queryClient.invalidateQueries({ queryKey: ["balance"] });
      queryClient.invalidateQueries({ queryKey: ["entries"] });
      setStatus("success");
      confetti.fire();
      toast.show({
        title: t(isIn ? "money.cashSuccessIn" : "money.cashSuccessOut"),
        description: t("money.cashSuccessSub", {
          amount: formatETB(amountMinor),
          ref: res?.data?.transaction_id || "—",
        }),
        tone: "success",
      });
      setTimeout(goBack, 1200);
    } catch (e) {
      // Honest error (e.g. /payments/p2p missing on backend): no fake success.
      setStatus("error");
      idemRef.current = generateCaptureKey();
      toast.show({
        title: t("money.paymentFailed"),
        description: e instanceof Error ? e.message : undefined,
        tone: "danger",
      });
    }
  };

  const channelLabel =
    channel === "telebirr" ? t("money.cashTelebirr")
    : channel === "cbe" ? t("money.cashCbe")
    : t("money.cashAgent");

  return (
    <Screen scroll={false}>
      <Header
        title={title}
        subtitle={t(isIn ? "money.cashInSub" : "money.cashOutSub")}
        onBack={step === 1 ? goBack : () => setStep((s) => (s === 3 ? 2 : 1))}
      />
      <PaySuccessConfetti trigger={confetti.trigger} style={{ flex: 1 }}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: 140, gap: 18 }}
        >
          {step === 1 ? (
            <>
              <Text style={[styles.stepTitle, { color: colors.text }]}>
                {t("money.cashChooseChannel")}
              </Text>
              <ChoiceCards
                accessibilityLabel={t("money.cashChooseChannel")}
                value={channel}
                onValueChange={pickChannel}
                options={[
                  {
                    value: "telebirr",
                    title: t("money.cashTelebirr"),
                    description: t(isIn ? "money.cashTelebirrInSub" : "money.cashTelebirrOutSub"),
                    badge: t("money.cashComingSoon"),
                    disabled: true,
                  },
                  {
                    value: "cbe",
                    title: t("money.cashCbe"),
                    description: t(isIn ? "money.cashCbeInSub" : "money.cashCbeOutSub"),
                    badge: t("money.cashComingSoon"),
                    disabled: true,
                  },
                  {
                    value: "agent",
                    title: t("money.cashAgent"),
                    description: t(isIn ? "money.cashAgentInSub" : "money.cashAgentOutSub"),
                  },
                ]}
              />
              <PrimaryActionButton
                label={t("money.continue")}
                onPress={() => setStep(2)}
              />
            </>
          ) : null}

          {step === 2 && channel === "agent" ? (
            <View style={{ gap: 16, alignItems: "center", paddingTop: 8 }}>
              <Text style={[styles.stepTitle, { color: colors.text, textAlign: "center" }]}>
                {t(isIn ? "money.cashAgentInTitle" : "money.cashAgentOutTitle")}
              </Text>
              <Text style={[styles.body, { color: colors.textMuted }]}>
                {t(isIn ? "money.cashAgentInText" : "money.cashAgentOutText")}
              </Text>
              {!isIn && (user?.msisdn || user?.walletAccountId) ? (
                <View style={styles.qrWrap}>
                  <QRCode
                    value={user?.msisdn || user?.walletAccountId || "unknown"}
                    size={196}
                    color="#0A0A0A"
                    backgroundColor="#FFFFFF"
                  />
                </View>
              ) : null}
              {phone ? (
                <View style={{ alignItems: "center", gap: 4 }}>
                  <Text style={[styles.body, { color: colors.textMuted }]}>{t("money.yourPhone")}</Text>
                  <Text style={[styles.phone, { color: colors.text }]}>{phone}</Text>
                </View>
              ) : null}
              <PrimaryActionButton label={t("money.done")} onPress={goBack} style={{ alignSelf: "stretch" }} />
            </View>
          ) : null}

          {step === 2 && channel !== "agent" ? (
            <>
              <Text style={[styles.stepTitle, { color: colors.text }]}>
                {channelLabel} · {title}
              </Text>
              <TextField
                label={t(
                  channel === "telebirr"
                    ? isIn ? "money.cashSourceTelebirr" : "money.cashDestTelebirr"
                    : isIn ? "money.cashSourceCbe" : "money.cashDestCbe",
                )}
                value={account}
                onChangeText={setAccount}
                placeholder={channel === "telebirr" ? "+251 911 223 344" : "1000 1234 56789"}
                keyboardType="phone-pad"
              />
              {!isIn && channel === "cbe" ? (
                <TextField
                  label={t("money.cashAccountName")}
                  value={accountName}
                  onChangeText={setAccountName}
                  placeholder={t("money.cashAccountName")}
                  autoCapitalize="words"
                />
              ) : null}
              <View>
                <Text style={[styles.label, { color: colors.textMuted }]}>{t("money.amount")}</Text>
                <MoneyField
                  value={amountMinor}
                  onChangeValue={setAmountMinor}
                  label={t("money.amountLabel")}
                  currency="ETB "
                  quickAmounts={[100_00, 500_00, 1_000_00, 5_000_00]}
                />
                {!isIn && hasBalance ? (
                  <Text style={[styles.hint, { color: colors.textMuted }]}>
                    {t("money.available", { amount: formatETB(balanceMinor) })}
                  </Text>
                ) : null}
                {amountError ? (
                  <Text style={[styles.hint, { color: colors.danger, fontWeight: "600" }]}>{amountError}</Text>
                ) : null}
              </View>
              <View style={{ minHeight: tipOpen ? 120 : 44 }}>
                <TipBubble
                  placement="bottom"
                  align="start"
                  width={300}
                  duration={0}
                  open={tipOpen}
                  onOpenChange={setTipOpen}
                  accessibilityLabel={title}
                  content={t(isIn ? "money.cashTipIn" : "money.cashTipOut", {
                    amount: formatETB(amountMinor),
                    channel: channelLabel,
                  })}
                >
                  <View style={styles.tipAnchor}>
                    <HugeiconsIcon icon={InformationCircleIcon} size={20} color={colors.azure} strokeWidth={1.8} />
                    <Text style={[styles.tipAnchorText, { color: colors.text }]}>
                      {title}: ETB {formatETB(amountMinor, 0)}
                    </Text>
                  </View>
                </TipBubble>
              </View>
              <PrimaryActionButton
                label={t("money.continue")}
                disabled={!detailsOk}
                onPress={() => { setPin(""); setPinError(undefined); setStatus("idle"); setStep(3); }}
              />
            </>
          ) : null}

          {step === 3 ? (
            <View style={{ gap: 10 }}>
              <Text style={[styles.stepTitle, { color: colors.text, textAlign: "center" }]}>
                {t("money.enterPin")}
              </Text>
              <Text style={[styles.body, { color: colors.textMuted }]}>
                {title} · ETB {formatETB(amountMinor)} · {channelLabel} · {account.trim()}
              </Text>
              <PinDots length={6} filled={pin.length} error={!!pinError} shakeKey={pinError} />
              <Text style={[styles.pinError, { color: colors.danger }]} accessibilityLiveRegion="polite">
                {pinError ?? " "}
              </Text>
              <PinPad
                disabled={status === "loading" || status === "success"}
                deleteLabel={t("money.deleteDigit")}
                onDigit={(d) => { setPinError(undefined); setPin((p) => (p.length < 6 ? p + d : p)); }}
                onDelete={() => setPin((p) => p.slice(0, -1))}
              />
              <View style={{ alignItems: "center", marginTop: 16 }}>
                <StatusButton
                  status={status}
                  disabled={pin.length < 4}
                  onPress={submit}
                  successLabel={t("money.done")}
                  errorLabel={t("money.paymentFailed")}
                >
                  {t(isIn ? "money.cashConfirmIn" : "money.cashConfirmOut")}
                </StatusButton>
              </View>
              <Pressable
                onPress={() => setStep(2)}
                accessibilityRole="button"
                accessibilityLabel={t("money.back")}
                hitSlop={8}
                style={{ alignSelf: "center", padding: 12 }}
              >
                <Text style={{ color: colors.azure, fontSize: 14.5, fontWeight: "700" }}>{t("money.back")}</Text>
              </Pressable>
            </View>
          ) : null}
        </ScrollView>
      </PaySuccessConfetti>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stepTitle: { fontSize: 20, fontWeight: "800", letterSpacing: -0.3 },
  label: { fontSize: 13, fontWeight: "700", marginBottom: 8 },
  hint: { fontSize: 12.5, marginTop: 6 },
  body: { fontSize: 14, lineHeight: 20, textAlign: "center" },
  phone: { fontSize: 20, fontWeight: "800", letterSpacing: 0.4 },
  qrWrap: { backgroundColor: "#FFFFFF", borderRadius: 20, padding: 16 },
  tipAnchor: { flexDirection: "row", alignItems: "center", gap: 8 },
  tipAnchorText: { fontSize: 14.5, fontWeight: "700" },
  pinError: { fontSize: 13, fontWeight: "600", textAlign: "center", minHeight: 18 },
});
