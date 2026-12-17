import { useRouter } from "expo-router";
import { CashInForm } from "../../../../src/features/cashops/CashInForm";
import { Header, Screen } from "../../../../src/components/mesob";
import { useT } from "../../../../src/i18n";

/** Standalone cash-in screen (operations hub embeds the form in-place). */
export function CashInScreen() {
  const t = useT();
  const router = useRouter();
  return (
    <Screen>
      <Header title={t("agent.opsCashInTitle")} subtitle={t("agent.opsCashInDesc")} onBack={() => router.back()} />
      <CashInForm />
    </Screen>
  );
}
