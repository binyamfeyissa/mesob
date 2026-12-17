/**
 * Agent profile / Me — Kinetik Phase 3. Real /agent/float data only:
 * no invented rating, earnings, phone, region or float-limit defaults.
 * Earnings = pending_settlement_minor as returned by the API (0 if absent).
 * Sync engine call and logout preserved; confirmations via PopDialog/toast.
 */
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import * as Clipboard from "expo-clipboard";
import { HugeiconsIcon } from "@hugeicons/react-native";
import {
  ArrowReloadHorizontalIcon, Coins01Icon, Location01Icon, Logout01Icon,
  Notification01Icon, Shield01Icon, SmartPhone01Icon, StarIcon,
  UserCircleIcon, Wallet01Icon,
} from "@hugeicons/core-free-icons";
import { useAuthStore } from "../../../../src/lib/authStore";
import { apiFetch, getAccessToken } from "../../../../src/api/client";
import { operationQueue } from "../../../../src/sync/queue";
import { syncPendingOperations } from "../../../../src/sync/engine";
import { opDetails, opLabelKey } from "../../../../src/features/cashops/SyncStatus";
import { useKinetikTheme } from "../../../../src/lib/kinetik/tokens/theme";
import { DonutChart } from "../../../../src/components/kinetik/donut-chart";
import { Timeline } from "../../../../src/components/kinetik/timeline";
import { PopDialog } from "../../../../src/components/kinetik/pop-dialog";
import { StatusButton, type ButtonStatus } from "../../../../src/components/kinetik/status-button";
import { CopyChip } from "../../../../src/components/kinetik/copy-chip";
import { Skeleton, SkeletonGroup } from "../../../../src/components/kinetik/skeleton-sweep";
import {
  Avatar, Card, Header, LanguagePicker, MesobRow, Screen, SectionTitle,
  ServerUrlSetting, StatusPill, ThemeRow, formatETB, useToast,
} from "../../../../src/components/mesob";
import { useT } from "../../../../src/i18n";

interface FloatData {
  agent_id: string;
  region_id: string;
  float_minor: number;
  float_limit_minor: number;
  pending_settlement_minor?: number;
  status: string;
  rating_score?: number;
  rating_count?: number;
}

const REGION_MAP: Record<string, string> = {
  ADDIS_ABABA: "Addis Ababa",
  HAWASSA: "Hawassa",
  DIRE_DAWA: "Dire Dawa",
  BAHIR_DAR: "Bahir Dar",
  MEKELLE: "Mekelle",
  ADAMA: "Adama",
  GONDAR: "Gondar",
  JIMMA: "Jimma",
};

function formatRegionName(regionId?: string): string {
  if (!regionId) return "—";
  const upper = regionId.toUpperCase().replace("-", "_");
  if (REGION_MAP[upper]) return REGION_MAP[upper];
  if (regionId.length > 20 || /^[0-9a-fA-F-]+$/.test(regionId)) return "—";
  return regionId
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

export function ProfileScreen() {
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const { colors } = useKinetikTheme();
  const { user, logout } = useAuthStore();
  const [syncStatus, setSyncStatus] = useState<ButtonStatus>("idle");
  const [pendingCount, setPendingCount] = useState(() => operationQueue.getPending().length);
  const [logoutOpen, setLogoutOpen] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["agent-float"],
    queryFn: (): Promise<{ data: FloatData }> => apiFetch("/agent/float"),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  });

  const agentData = data?.data;
  const agentStatus = agentData?.status ?? "UNREGISTERED";
  const floatMinor = agentData?.float_minor ?? 0;
  const limitMinor = agentData?.float_limit_minor ?? 0;
  const usedMinor = Math.max(0, limitMinor - floatMinor);
  const earningsMinor = agentData?.pending_settlement_minor ?? 0;
  const msisdn = user?.msisdn ?? "—";
  const queueOps = operationQueue.getAll().slice(0, 5);

  const handleSync = async () => {
    const token = getAccessToken();
    if (!token) {
      toast.show({ title: t("agent.syncTitle"), description: t("agent.syncNotSignedIn"), tone: "danger" });
      return;
    }
    setSyncStatus("loading");
    try {
      await syncPendingOperations(token);
      setPendingCount(operationQueue.getPending().length);
      setSyncStatus("success");
      toast.show({ title: t("agent.syncComplete"), tone: "success" });
    } catch {
      setSyncStatus("error");
      toast.show({ title: t("agent.syncTitle"), description: t("agent.syncFailed"), tone: "danger" });
    } finally {
      setTimeout(() => setSyncStatus("idle"), 1600);
    }
  };

  return (
    <Screen>
      <Header title={t("agent.profileTitle")} subtitle={t("agent.profileSub")} />

      <Card style={styles.hero}>
        <Avatar name={msisdn} size={58} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.displayName, { color: colors.text }]}>{msisdn}</Text>
          <Text style={[styles.heroSub, { color: colors.textMuted }]}>
            {t("agent.profileRegistered")}
          </Text>
          <View style={styles.pillsRow}>
            <StatusPill
              label={agentStatus}
              tone={agentStatus === "ACTIVE" ? "success" : agentStatus === "SUSPENDED" ? "danger" : "warning"}
            />
            {agentData?.rating_score != null && agentData?.rating_count != null ? (
              <View style={[styles.ratingBadge, { backgroundColor: colors.emberSoft }]}>
                <HugeiconsIcon icon={StarIcon} size={12} color={colors.ember} strokeWidth={2} />
                <Text style={[styles.ratingText, { color: colors.ember }]}>
                  {t("agent.profileRating", {
                    score: agentData.rating_score.toFixed(1),
                    count: agentData.rating_count,
                  })}
                </Text>
              </View>
            ) : null}
          </View>
          {agentData?.agent_id ? (
            <View style={styles.copyRow}>
              <Text style={[styles.heroSub, { color: colors.textMuted }]}>{t("agent.profileAgentId")}</Text>
              <CopyChip
                value={agentData.agent_id}
                label={t("agent.profileCopyId")}
                onCopy={(v) => Clipboard.setStringAsync(v)}
              />
            </View>
          ) : null}
        </View>
      </Card>

      <SectionTitle title={t("agent.profileEarnings")} />
      <Card>
        <View style={styles.earningsRow}>
          <View style={[styles.earningsIcon, { backgroundColor: colors.emberSoft }]}>
            <HugeiconsIcon icon={Coins01Icon} size={22} color={colors.ember} strokeWidth={1.8} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.heroSub, { color: colors.textMuted }]}>
              {t("agent.profilePendingEarnings")}
            </Text>
            {isLoading ? (
              <SkeletonGroup accessibilityLabel={t("common.loading")}>
                <Skeleton width="45%" height={26} radius={8} />
              </SkeletonGroup>
            ) : (
              <Text style={[styles.earningsAmount, { color: colors.text }]}>
                ETB {formatETB(earningsMinor)}
              </Text>
            )}
          </View>
        </View>
        <StatusButton
          status="idle"
          onPress={() => router.push("/(tabs)/withdraw" as never)}
          style={styles.cta}
        >
          {t("agent.profileWithdraw")}
        </StatusButton>
      </Card>

      {limitMinor > 0 ? (
        <>
          <SectionTitle title={t("agent.float")} />
          <Card style={styles.donutCard}>
            <DonutChart
              accessibilityLabel={t("agent.float")}
              centerLabel={t("agent.available")}
              size={180}
              formatValue={(v) => `ETB ${formatETB(v, 0)}`}
              data={[
                { label: t("agent.available"), value: floatMinor, color: colors.ember },
                { label: t("agent.used"), value: usedMinor, color: colors.ice },
              ]}
            />
          </Card>
        </>
      ) : null}

      <SectionTitle title={t("agent.profileAccount")} />
      <View style={styles.rows}>
        <MesobRow
          icon={SmartPhone01Icon}
          iconColor={colors.ember}
          iconBg={colors.emberSoft}
          title={t("agent.profilePhone")}
          subtitle={t("agent.profilePhoneSub")}
          trailing={<Text style={[styles.rowValue, { color: colors.text }]}>{msisdn}</Text>}
        />
        <MesobRow
          icon={Location01Icon}
          iconColor={colors.ember}
          iconBg={colors.emberSoft}
          title={t("agent.profileRegion")}
          subtitle={t("agent.profileRegionSub")}
          trailing={
            <Text style={[styles.rowValue, { color: colors.text }]}>
              {formatRegionName(agentData?.region_id)}
            </Text>
          }
        />
        <MesobRow
          icon={Wallet01Icon}
          iconColor={colors.ember}
          iconBg={colors.emberSoft}
          title={t("agent.profileMaxFloat")}
          subtitle={t("agent.profileMaxFloatSub")}
          trailing={
            <Text style={[styles.rowValue, { color: colors.text }]}>
              {limitMinor > 0 ? `ETB ${formatETB(limitMinor, 0)}` : "—"}
            </Text>
          }
        />
        <MesobRow
          icon={Shield01Icon}
          iconColor={colors.ember}
          iconBg={colors.emberSoft}
          title={t("agent.profileVerification")}
          subtitle={t("agent.profileVerificationSub")}
          trailing={
            <StatusPill
              label={agentStatus}
              tone={agentStatus === "ACTIVE" ? "success" : agentStatus === "SUSPENDED" ? "danger" : "warning"}
            />
          }
        />
        <MesobRow
          icon={UserCircleIcon}
          iconColor={colors.ember}
          iconBg={colors.emberSoft}
          title={t("agent.profileRole")}
          subtitle={t("agent.profileRoleSub")}
          trailing={<Text style={[styles.rowValue, { color: colors.text }]}>{user?.role ?? "—"}</Text>}
        />
        <MesobRow
          icon={Notification01Icon}
          iconColor={colors.ember}
          iconBg={colors.emberSoft}
          title={t("home.notifications")}
          subtitle={t("agent.profileNotificationsSub")}
          onPress={() => router.push("/notifications" as never)}
        />
      </View>

      {queueOps.length > 0 ? (
        <>
          <SectionTitle title={t("agent.profileRecentQueue")} />
          <Timeline
            events={queueOps.map((op) => {
              const { msisdn: opMsisdn, amountMinor } = opDetails(op);
              return {
                key: op.id,
                title: t(opLabelKey(op.type)),
                time: new Date(op.capturedAt).toLocaleString(),
                description: [
                  opMsisdn,
                  amountMinor != null ? `ETB ${formatETB(amountMinor)}` : "",
                  op.status,
                ].filter(Boolean).join(" · "),
                state: op.status === "SYNCED" ? "done" as const : "current" as const,
              };
            })}
          />
        </>
      ) : null}

      <SectionTitle title={t("agent.profileDataSync")} />
      <View style={styles.rows}>
        <ThemeRow />
        <LanguagePicker />
        <ServerUrlSetting />
        <StatusButton
          status={syncStatus}
          onPress={handleSync}
          successLabel={t("common.done")}
          errorLabel={t("common.retry")}
        >
          {pendingCount > 0
            ? t("agent.profileSyncQueuePending", { count: pendingCount })
            : t("agent.profileSyncQueue")}
        </StatusButton>
        <MesobRow
          icon={ArrowReloadHorizontalIcon}
          iconColor={colors.ember}
          iconBg={colors.emberSoft}
          title={t("agent.syncTitle")}
          subtitle={t("agent.syncQueueSub")}
          onPress={() => router.push("/(tabs)/sync-progress" as never)}
        />
        <MesobRow
          icon={Logout01Icon}
          iconColor={colors.danger}
          iconBg={colors.surfaceSunken}
          title={t("agent.profileLogout")}
          onPress={() => setLogoutOpen(true)}
        />
      </View>

      <PopDialog
        visible={logoutOpen}
        onClose={() => setLogoutOpen(false)}
        title={t("agent.profileLogoutTitle")}
        message={t("agent.profileLogoutText")}
        actions={[
          { label: t("common.cancel"), onPress: () => setLogoutOpen(false) },
          {
            label: t("agent.profileLogout"),
            tone: "danger",
            onPress: () => {
              setLogoutOpen(false);
              logout();
            },
          },
        ]}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: "row", alignItems: "flex-start", gap: 14 },
  displayName: { fontSize: 17, fontWeight: "800" },
  heroSub: { fontSize: 12.5, marginTop: 2 },
  pillsRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8, flexWrap: "wrap" },
  ratingBadge: {
    flexDirection: "row", alignItems: "center", gap: 4,
    borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4,
  },
  ratingText: { fontSize: 11, fontWeight: "800" },
  copyRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 10, flexWrap: "wrap" },
  earningsRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  earningsIcon: {
    width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center",
  },
  earningsAmount: { fontSize: 21, fontWeight: "800", marginTop: 2 },
  cta: { marginTop: 16 },
  donutCard: { alignItems: "center", paddingVertical: 20 },
  rows: { gap: 10 },
  rowValue: { fontSize: 13.5, fontWeight: "800" },
});
