/**
 * Send money — there is NO POST /payments/p2p endpoint on the server yet
 * (endpoint audit, Phase 2). Honest unavailable state: fields stay visible
 * so the shape is familiar, but nothing can be submitted or faked.
 */
import { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { MoneyField } from "../../components/kinetik/money-field";
import { PhoneField, isValidEthiopianMobile } from "../../components/mesob";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { PrimaryButton, UnavailableNotice } from "./PaymentFlow";
import { useT } from "../../i18n";

export function P2PForm() {
  const t = useT();
  const { colors } = useKinetikTheme();
  const [phone, setPhone] = useState("");
  const [amountMinor, setAmountMinor] = useState(0);
  const phoneError =
    phone.length > 0 && !isValidEthiopianMobile(phone) ? t("money.invalidPhone") : undefined;

  return (
    <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
      <View style={{ gap: 18 }}>
        <UnavailableNotice title={t("money.sendUnavailableTitle")} text={t("money.sendUnavailable")} />
        <View>
          <Text style={{ fontSize: 13, fontWeight: "700", marginBottom: 8, color: colors.textMuted }}>
            {t("money.amount")}
          </Text>
          <MoneyField value={amountMinor} onChangeValue={setAmountMinor}
            label={t("money.amountLabel")} currency="ETB " />
        </View>
        <PhoneField label={t("money.recipientPhone")} value={phone}
          onChangeText={setPhone} error={phoneError} />
        {/* Disabled on purpose: no server endpoint exists to send to. */}
        <PrimaryButton label={t("money.send")} onPress={() => {}} disabled />
      </View>
    </ScrollView>
  );
}
