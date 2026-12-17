/**
 * Pay a bill — real endpoint POST /payments/bill.
 * Server expects `account_ref` (not `reference`) and holds the payment
 * PENDING until the biller confirms; never shown as paid before that.
 */
import { useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "../../api/client";
import { generateCaptureKey } from "../../sync/idempotency";
import { verifyPin } from "../../utils/pin";
import { MorphSheet } from "../../components/kinetik/morph-sheet";
import { ConfettiBurst } from "../../components/kinetik/confetti-burst";
import type { ButtonStatus } from "../../components/kinetik/status-button";
import { StatusPill, formatETB, useToast } from "../../components/mesob";
import { useWalletBalance } from "../wallet/BalanceCard";
import { AmountStep, ConfirmPinSheet, TextField } from "./PaymentFlow";
import { useT } from "../../i18n";

export function BillPayForm() {
  const t = useT();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { balanceMinor, hasBalance } = useWalletBalance();

  const [billerId, setBillerId] = useState("");
  const [accountRef, setAccountRef] = useState("");
  const [amountMinor, setAmountMinor] = useState(0);
  const [pin, setPin] = useState("");
  const [pinError, setPinError] = useState<string | undefined>();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [status, setStatus] = useState<ButtonStatus>("idle");
  const [confetti, setConfetti] = useState(0);
  const idemRef = useRef<string | null>(null);

  const amountError =
    amountMinor > 0 && hasBalance && amountMinor > balanceMinor ? t("money.insufficient") : undefined;
  const canContinue =
    billerId.trim().length > 0 && accountRef.trim().length > 0 && amountMinor > 0 && !amountError;

  const openConfirm = () => {
    setPin("");
    setPinError(undefined);
    setStatus("idle");
    idemRef.current = generateCaptureKey();
    setSheetOpen(true);
  };

  const pay = async () => {
    if (status === "loading" || status === "success") return;
    if (!(await verifyPin(pin))) {
      setPinError(t("money.wrongPin"));
      setPin("");
      return;
    }
    setPinError(undefined);
    setStatus("loading");
    const idemKey = idemRef.current ?? generateCaptureKey();
    try {
      const res = await apiFetch<{ data: { transaction_id?: string; status?: string; biller_ref?: string } }>(
        "/payments/bill",
        {
          method: "POST",
          headers: { "Idempotency-Key": idemKey },
          body: JSON.stringify({
            biller_id: billerId.trim(),
            account_ref: accountRef.trim(),
            amount_minor: amountMinor,
            idempotency_key: idemKey,
          }),
        },
      );
      queryClient.invalidateQueries({ queryKey: ["balance"] });
      queryClient.invalidateQueries({ queryKey: ["entries"] });
      const completed = res?.data?.status === "COMPLETED";
      setStatus("success");
      if (completed) setConfetti((c) => c + 1);
      toast.show({
        title: completed ? t("money.statusCompleted") : t("money.billSubmitted"),
        description: completed
          ? t("money.billPaidSub", {
              amount: formatETB(amountMinor),
              ref: res?.data?.biller_ref || res?.data?.transaction_id || "—",
            })
          : t("money.billPendingSub"),
        tone: completed ? "success" : "warning",
      });
      setTimeout(() => {
        setSheetOpen(false);
        setBillerId("");
        setAccountRef("");
        setAmountMinor(0);
        setPin("");
        setStatus("idle");
      }, 900);
    } catch (e) {
      setStatus("error");
      idemRef.current = generateCaptureKey();
      toast.show({
        title: t("money.paymentFailed"),
        description: e instanceof Error ? e.message : undefined,
        tone: "danger",
      });
    }
  };

  return (
    <ConfettiBurst trigger={confetti} style={{ flex: 1 }}>
      <MorphSheet
        open={sheetOpen}
        onOpenChange={(open) => { if (status !== "loading") setSheetOpen(open); }}
        snapPoints={[0.78, 0.94]}
        accessibilityLabel={t("money.confirmTitle")}
        sheet={
          <ConfirmPinSheet
            title={t("money.confirmTitle")}
            rows={[
              { label: t("money.to"), value: billerId.trim() },
              { label: t("money.accountRef"), value: accountRef.trim() },
              { label: t("money.amount"), value: `ETB ${formatETB(amountMinor)}` },
            ]}
            pin={pin}
            onPinChange={(p) => { setPin(p); setPinError(undefined); }}
            pinError={pinError}
            status={status}
            confirmLabel={t("money.pay")}
            onConfirm={pay}
            onBack={() => setSheetOpen(false)}
          />
        }
      >
        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 140 }}>
          <View style={{ gap: 18 }}>
            <View style={{ flexDirection: "row" }}>
              <StatusPill label={t("money.statusPending")} tone="warning" />
            </View>
            <AmountStep
              amountMinor={amountMinor}
              onAmountChange={setAmountMinor}
              balanceMinor={hasBalance ? balanceMinor : undefined}
              error={amountError}
              canContinue={canContinue}
              onContinue={openConfirm}
            >
              <View style={{ gap: 18 }}>
                <TextField
                  label={t("money.billerId")}
                  value={billerId}
                  onChangeText={setBillerId}
                  placeholder={t("money.billerId")}
                  hint={t("money.billerIdHint")}
                />
                <TextField
                  label={t("money.accountRef")}
                  value={accountRef}
                  onChangeText={setAccountRef}
                  placeholder={t("money.accountRef")}
                  hint={t("money.accountRefHint")}
                />
              </View>
            </AmountStep>
          </View>
        </ScrollView>
      </MorphSheet>
    </ConfettiBurst>
  );
}
