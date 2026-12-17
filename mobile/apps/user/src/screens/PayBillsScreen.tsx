/** Pay bills — Kinetik redesign. Real POST /payments/bill (PENDING). */
import { View } from "react-native";
import { useNav } from "../navigation/NavContext";
import { Header, Screen } from "../../../../src/components/mesob";
import { BalanceCard } from "../../../../src/features/wallet/BalanceCard";
import { BillPayForm } from "../../../../src/features/payments/BillPayForm";
import { useT } from "../../../../src/i18n";

export function PayBillsScreen() {
  const t = useT();
  const { goBack } = useNav();
  return (
    <Screen scroll={false}>
      <Header title={t("money.payBills")} subtitle={t("money.payBillsSub")} onBack={goBack} />
      <View style={{ marginBottom: 18 }}>
        <BalanceCard />
      </View>
      <View style={{ flex: 1 }}>
        <BillPayForm />
      </View>
    </Screen>
  );
}
