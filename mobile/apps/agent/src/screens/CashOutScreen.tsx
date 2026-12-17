import { useRouter } from "expo-router";
import { CashOutForm } from "../../../../src/features/cashops/CashOutForm";
import { Header, Screen } from "../../../../src/components/mesob";
import { useT } from "../../../../src/i18n";

/** Standalone cash-out screen (operations hub embeds the form in-place). */
export function CashOutScreen() {
  const t = useT();
  const router = useRouter();
  return (
    <Screen>
      <Header title={t("agent.opsCashOutTitle")} subtitle={t("agent.opsCashOutDesc")} onBack={() => router.back()} />
      <CashOutForm />
    </Screen>
  );
}
