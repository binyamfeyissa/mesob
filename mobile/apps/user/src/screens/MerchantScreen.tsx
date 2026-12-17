/**
 * Add & pay — Kinetik redesign.
 * Endpoint audit: top-up/deposit has no user endpoint; the old screen
 * miswired POST /payments/merchant as a "deposit". That endpoint is a
 * merchant payment (wallet debit), so it is presented as paying a
 * merchant, and Add is an honest unavailable state.
 */
import { View } from "react-native";
import { useNav } from "../navigation/NavContext";
import { Header, Screen, SectionTitle } from "../../../../src/components/mesob";
import { BalanceCard } from "../../../../src/features/wallet/BalanceCard";
import { MerchantPayForm } from "../../../../src/features/payments/MerchantPayForm";
import { UnavailableNotice } from "../../../../src/features/payments/PaymentFlow";
import { useT } from "../../../../src/i18n";

export function MerchantScreen() {
  const t = useT();
  const { goBack } = useNav();
  return (
    <Screen scroll={false}>
      <Header title={t("money.addPay")} subtitle={t("money.payMerchantSub")} onBack={goBack} />
      <View style={{ gap: 14, marginBottom: 6 }}>
        <BalanceCard />
        <UnavailableNotice title={t("money.addUnavailableTitle")} text={t("money.addUnavailable")} />
      </View>
      <SectionTitle title={t("money.payMerchant")} />
      <View style={{ flex: 1 }}>
        <MerchantPayForm />
      </View>
    </Screen>
  );
}
