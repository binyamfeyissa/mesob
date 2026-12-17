/** Payments hub — send (unavailable), bills and merchant (real). */
import { useState } from "react";
import { View } from "react-native";
import { FilterChips } from "../../../../src/components/kinetik/filter-chips";
import { Header, Screen } from "../../../../src/components/mesob";
import { P2PForm } from "../../../../src/features/payments/P2PForm";
import { BillPayForm } from "../../../../src/features/payments/BillPayForm";
import { MerchantPayForm } from "../../../../src/features/payments/MerchantPayForm";
import { useT } from "../../../../src/i18n";

type PayTab = "send" | "bills" | "merchant";

export function PaymentsScreen() {
  const t = useT();
  const [tab, setTab] = useState<PayTab>("send");
  return (
    <Screen scroll={false}>
      <Header title={t("money.payments")} />
      <FilterChips
        accessibilityLabel={t("money.payments")}
        multiple={false}
        value={[tab]}
        onValueChange={(v) => { if (v[0]) setTab(v[0] as PayTab); }}
        options={[
          { value: "send", label: t("money.send") },
          { value: "bills", label: t("money.payBills") },
          { value: "merchant", label: t("money.payMerchant") },
        ]}
        style={{ marginBottom: 18 }}
      />
      <View style={{ flex: 1 }}>
        {tab === "send" ? <P2PForm /> : tab === "bills" ? <BillPayForm /> : <MerchantPayForm />}
      </View>
    </Screen>
  );
}
