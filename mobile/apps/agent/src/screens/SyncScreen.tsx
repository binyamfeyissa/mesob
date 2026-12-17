import { useRouter } from "expo-router";
import { SyncStatus } from "../../../../src/features/cashops/SyncStatus";
import { Header, Screen } from "../../../../src/components/mesob";
import { useT } from "../../../../src/i18n";

/** Standalone queue screen (sync-progress route runs the sync engine). */
export function SyncScreen() {
  const t = useT();
  const router = useRouter();
  return (
    <Screen>
      <Header title={t("agent.syncTitle")} subtitle={t("agent.syncQueueSub")} onBack={() => router.back()} />
      <SyncStatus />
    </Screen>
  );
}
