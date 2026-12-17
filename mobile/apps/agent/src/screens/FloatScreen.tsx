import { useRouter } from "expo-router";
import { FloatStatus } from "../../../../src/features/cashops/FloatStatus";
import { Header, Screen } from "../../../../src/components/mesob";
import { useT } from "../../../../src/i18n";

export function FloatScreen() {
  const t = useT();
  const router = useRouter();
  return (
    <Screen>
      <Header title={t("agent.floatTitle")} subtitle={t("agent.floatSub")} onBack={() => router.back()} />
      <FloatStatus />
    </Screen>
  );
}
