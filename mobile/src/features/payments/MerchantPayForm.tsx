/**
 * Pay a merchant — real endpoint POST /payments/merchant.
 * This debits the wallet to a merchant; it is NOT a deposit/top-up.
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
import { formatETB, useToast } from "../../components/mesob";
import { useWalletBalance } from "../wallet/BalanceCard";
import { AmountStep, ConfirmPinSheet, TextField } from "./PaymentFlow";
import { useT } from "../../i18n";

export function MerchantPayForm() {
  const t = useT();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { balanceMinor, hasBalance } = useWalletBalance();

  const [merchantId, setMerchantId] = useState("");
  const [amountMinor, setAmountMinor] = useState(0);
  const [pin, setPin] = useState("");
  const [pinError, setPinError] = useState<string | undefined>();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [status, setStatus] = useState<ButtonStatus>("idle");
  const [confetti, setConfetti] = useState(0);
  const idemRef = useRef<string | null>(null);

  const amountError =
    amountMinor > 0 && hasBalance && amountMinor > balanceMinor ? t("money.insufficient") : undefined;
  const canContinue = merchantId.trim().length > 0 && amountMinor > 0 && !amountError;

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
      const res = await apiFetch<{ data: { transaction_id?: string; status?: string; receipt_ref?: string } }>(
        "/payments/merchant",
        {
          method: "POST",
          headers: { "Idempotency-Key": idemKey },
          body: JSON.stringify({
            merchant_id: merchantId.trim(),
            amount_minor: amountMinor,
            idempotency_key: idemKey,
          }),
        },
      );
      queryClient.invalidateQueries({ queryKey: ["balance"] });
      queryClient.invalidateQueries({ queryKey: ["entries"] });
      setStatus("success");
      setConfetti((c) => c + 1);
      toast.show({
        title: t("money.merchantPaid"),
        description: t("money.merchantPaidSub", {
          amount: formatETB(amountMinor),
          ref: res?.data?.receipt_ref || res?.data?.transaction_id || "—",
        }),
        tone: "success",
      });
      setTimeout(() => {
        setSheetOpen(false);
        setMerchantId("");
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
              { label: t("money.to"), value: merchantId.trim() },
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
        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <View style={{ gap: 18 }}>
            <AmountStep
              amountMinor={amountMinor}
              onAmountChange={setAmountMinor}
              balanceMinor={hasBalance ? balanceMinor : undefined}
              error={amountError}
              canContinue={canContinue}
              onContinue={openConfirm}
            >
              <TextField
                label={t("money.merchantId")}
                value={merchantId}
                onChangeText={setMerchantId}
                placeholder={t("money.merchantId")}
                hint={t("money.merchantIdHint")}
              />
            </AmountStep>
          </View>
        </ScrollView>
      </MorphSheet>
    </ConfettiBurst>
  );
}
