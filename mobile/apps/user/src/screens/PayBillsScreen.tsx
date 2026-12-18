/** Pay bills — Kinetik redesign. Real POST /payments/bill (PENDING). */
import { Component, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { useNav } from "../navigation/NavContext";
import { Header, Screen } from "../../../../src/components/mesob";
import { BillPayForm } from "../../../../src/features/payments/BillPayForm";
import { useKinetikTheme } from "../../../../src/lib/kinetik/tokens/theme";
import { useT } from "../../../../src/i18n";

/**
 * Guard: a render fault in the bill form must show a way back, never
 * take the whole app down (Pay Bills crashed on open, 2026-12-18).
 * The old BalanceCard/Skeleton header is gone — the form already shows
 * the available balance under the amount.
 */
class BillFormBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    /* fallback UI below is the recovery path */
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function BillFormFallback({ onBack }: { onBack: () => void }) {
  const t = useT();
  const { colors } = useKinetikTheme();
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 16, padding: 24 }}>
      <Text style={{ color: colors.text, fontSize: 17, fontWeight: "700", textAlign: "center" }}>
        {t("money.payBills")}
      </Text>
      <Text style={{ color: colors.textMuted, fontSize: 14, textAlign: "center" }}>
        {t("money.paymentFailed")}
      </Text>
      <Pressable
        onPress={onBack}
        accessibilityRole="button"
        accessibilityLabel={t("money.back")}
        style={{
          backgroundColor: colors.ember, borderRadius: 16,
          paddingVertical: 14, paddingHorizontal: 28,
        }}
      >
        <Text style={{ color: colors.onEmber, fontSize: 15, fontWeight: "800" }}>
          {t("money.back")}
        </Text>
      </Pressable>
    </View>
  );
}

export function PayBillsScreen() {
  const t = useT();
  const { goBack } = useNav();
  return (
    <Screen scroll={false}>
      <Header title={t("money.payBills")} subtitle={t("money.payBillsSub")} onBack={goBack} />
      <View style={{ flex: 1 }}>
        <BillFormBoundary fallback={<BillFormFallback onBack={goBack} />}>
          <BillPayForm />
        </BillFormBoundary>
      </View>
    </Screen>
  );
}
