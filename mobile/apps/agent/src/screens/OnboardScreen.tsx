import { useRouter } from "expo-router";
import { OnboardForm } from "../../../../src/features/cashops/OnboardForm";
import { Header, Screen } from "../../../../src/components/mesob";
import { useT } from "../../../../src/i18n";

export function OnboardScreen() {
  const t = useT();
  const router = useRouter();
  return (
    <Screen>
      <Header title={t("agent.onboardTitle")} subtitle={t("agent.opsOnboardDesc")} onBack={() => router.back()} />
      <OnboardForm />
    </Screen>
  );
}
