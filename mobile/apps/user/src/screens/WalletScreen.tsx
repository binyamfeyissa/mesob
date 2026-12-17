/**
 * Mesob user home — reimagined.
 * Editorial greeting, static balance card (no flip), honest agent-cash
 * notice (no in-app deposit/withdraw API for users), bento actions to
 * Groups / Loans / Pay bills / Activity, next-due countdown from real
 * group dates, group cards with cycle Donut + Avatar Stack, recent
 * activity Timeline. No person-to-person payment entry.
 * Queries preserved: /identity/me (shared "profile" cache),
 * /ledger/accounts/:id/balance, /iqub/groups,
 * /ledger/accounts/:id/entries, unread notifications. No fake data.
 */
import React, { useCallback, useMemo, useState } from "react";
import { Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react-native";
import {
  Cash01Icon, HelpCircleIcon, Invoice01Icon, Notification01Icon,
  QrCodeIcon, ReceiptTextIcon, UserGroupIcon,
} from "@hugeicons/core-free-icons";
import { apiFetch } from "../../../../src/api/client";
import { useUnreadNotificationsCount } from "../../../../src/api/notification";
import { useAuthStore } from "../../../../src/lib/authStore";
import { useNav } from "../navigation/NavContext";
import { useKinetikTheme } from "../../../../src/lib/kinetik/tokens/theme";
import { AvatarStack } from "../../../../src/components/kinetik/avatar-stack";
import { Countdown } from "../../../../src/components/kinetik/countdown";
import { DonutChart } from "../../../../src/components/kinetik/donut-chart";
import { EmptyState } from "../../../../src/components/kinetik/empty-state";
import { Skeleton, SkeletonGroup } from "../../../../src/components/kinetik/skeleton-sweep";
import { Timeline } from "../../../../src/components/kinetik/timeline";
import { WordCascade } from "../../../../src/components/kinetik/word-cascade";
import { HomeBalanceCard } from "../../../../src/features/wallet/HomeBalanceCard";
import { IconButton, SectionTitle, StatusPill, formatETB } from "../../../../src/components/mesob";
import { Screen } from "../../../../src/components/mesob";
import { useT } from "../../../../src/i18n";

const GOLD = "#C9A24B";

interface BalanceResponse { data: { account_id: string; balance_minor: number; currency: string; as_of: string } }
interface ProfileResponse { data: { full_name?: string; msisdn?: string } }
interface Entry {
  id: string; direction: "D" | "C"; amount_minor: number;
  currency?: string; type?: string; counterparty?: string; created_at: string;
}
interface EntriesResponse { data: Entry[] }

function txnTitleKey(e: Entry): string {
  switch (e.type) {
    case "LOAN_REPAYMENT": return "money.txnLoanRepayment";
    case "LOAN_DISBURSEMENT": return "money.txnLoanDisbursement";
    case "IQUB_CONTRIBUTION": return "money.txnIqub";
    case "IDDIR_PAYMENT": return "money.txnIddir";
    case "CASH_IN": return "money.txnCashIn";
    case "CASH_OUT": return "money.txnCashOut";
    case "BILL_PAYMENT": return "money.txnBill";
    default: return e.direction === "C" ? "common.received" : "common.sent";
  }
}
function entryDate(iso: string, todayLabel: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  return d.toDateString() === new Date().toDateString()
    ? `${todayLabel}, ${time}`
    : `${d.toLocaleDateString("en-US", { month: "short", day: "numeric" })}, ${time}`;
}
function initialsOf(name: string, msisdn: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length > 0) {
    return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
  }
  const digits = msisdn.replace(/\D/g, "");
  return digits ? digits.slice(-2) : "M";
}

export function WalletScreen() {
  const t = useT();
  const { colors } = useKinetikTheme();
  const { user } = useAuthStore();
  const { push: pushSubScreen } = useNav();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);

  const { data: unreadData } = useUnreadNotificationsCount();
  const unreadCount = unreadData?.data?.count || 0;

  // Same query key/endpoint as ProfileScreen — real name for the top bar.
  const profileQuery = useQuery({
    queryKey: ["profile"],
    queryFn: () => apiFetch<ProfileResponse>("/identity/me"),
    enabled: !!user?.userId,
  });
  const fullName = profileQuery.data?.data?.full_name?.trim() || "";
  const msisdn = profileQuery.data?.data?.msisdn || user?.msisdn || "";
  const displayName = fullName || (msisdn ? `+${msisdn.replace(/^\+/, "")}` : "Mesob");
  const firstName = fullName ? fullName.split(/\s+/)[0] : "";

  const balanceQuery = useQuery<BalanceResponse>({
    queryKey: ["balance", user?.walletAccountId],
    queryFn: () => apiFetch(`/ledger/accounts/${user?.walletAccountId}/balance`),
    enabled: !!user?.walletAccountId,
    refetchInterval: 60_000,
  });
  const balanceMinor = balanceQuery.data?.data?.balance_minor ?? 0;

  const groupsQuery = useQuery({
    queryKey: ["iqub-groups"],
    queryFn: () => apiFetch<{ data: any[] }>("/iqub/groups"),
    enabled: !!user?.userId,
  });
  const groups = useMemo(() => (groupsQuery.data?.data ?? []).slice(0, 3), [groupsQuery.data?.data]);

  const accountId = user?.walletAccountId ?? "";
  const entriesQuery = useQuery<EntriesResponse>({
    queryKey: ["entries", accountId, 5],
    queryFn: () => apiFetch(`/ledger/accounts/${accountId}/entries?limit=5`),
    enabled: !!accountId,
  });
  const entries = useMemo(() => (entriesQuery.data?.data ?? []).slice(0, 5), [entriesQuery.data?.data]);

  // Month in/out from the real entries we have; hidden when none this month.
  const monthTotals = useMemo(() => {
    const now = new Date();
    let inMinor = 0, outMinor = 0, any = false;
    for (const e of entries) {
      const d = new Date(e.created_at);
      if (d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()) {
        any = true;
        if (e.direction === "C") inMinor += e.amount_minor; else outMinor += e.amount_minor;
      }
    }
    return any ? { inMinor, outMinor } : null;
  }, [entries]);

  const nextDue = useMemo(() => {
    let best: { at: number; name: string; amountMinor: number } | null = null;
    for (const g of groupsQuery.data?.data ?? []) {
      const raw = g?.cycle?.due_date ?? g?.next_collection ?? g?.next_collection_at;
      const at = raw ? new Date(raw).getTime() : NaN;
      if (!Number.isNaN(at) && at > Date.now() && (!best || at < best.at)) {
        best = { at, name: g?.name || "Iqub", amountMinor: Number(g?.cycle_minor ?? g?.contribution_minor ?? 0) || 0 };
      }
    }
    return best;
  }, [groupsQuery.data?.data]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([
      groupsQuery.refetch(), entriesQuery.refetch(), profileQuery.refetch(),
      queryClient.refetchQueries({ queryKey: ["balance"] }),
      queryClient.refetchQueries({ queryKey: ["notifications"] }),
    ]);
    setRefreshing(false);
  }, [groupsQuery, entriesQuery, profileQuery, queryClient]);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? t("home.goodMorning") : hour < 18 ? t("home.goodAfternoon") : t("home.goodEvening");

  const actions: { label: string; sub: string; icon: IconSvgElement; tint: string; tintBg: string; onPress: () => void }[] = [
    {
      label: t("tab.groups"), sub: t("money.homeGroupsSub"), icon: UserGroupIcon,
      tint: colors.azure, tintBg: colors.azureSoft,
      onPress: () => router.push("/community" as any),
    },
    {
      label: t("tab.loan"), sub: t("money.homeLoansSub"), icon: Cash01Icon,
      tint: GOLD, tintBg: "rgba(201,162,75,0.14)",
      onPress: () => router.push("/(tabs)/loans" as any),
    },
    {
      label: t("money.payBills"), sub: t("money.payBillsSub"), icon: Invoice01Icon,
      tint: colors.azure, tintBg: colors.azureSoft,
      onPress: () => pushSubScreen("pay-bills"),
    },
    {
      label: t("activity.title"), sub: t("money.homeActivitySub"), icon: ReceiptTextIcon,
      tint: GOLD, tintBg: "rgba(201,162,75,0.14)",
      onPress: () => router.push("/statements" as any),
    },
  ];

  return (
    <Screen
      contentStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.azure} colors={[colors.azure]} />}
    >
      {/* Top bar: real initials, bell with count, help */}
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.push("/(tabs)/profile" as any)}
          accessibilityRole="button"
          accessibilityLabel={displayName}
          style={[styles.avatar, { backgroundColor: colors.azureSoft, borderColor: GOLD }]}
        >
          <Text style={[styles.avatarText, { color: colors.azure }]}>
            {initialsOf(fullName, msisdn)}
          </Text>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.topName, { color: colors.text }]} numberOfLines={1}>{displayName}</Text>
          <Text style={[styles.topSub, { color: colors.textMuted }]} numberOfLines={1}>
            {fullName && msisdn ? `+${msisdn.replace(/^\+/, "")}` : greeting}
          </Text>
        </View>
        <View>
          <IconButton
            icon={Notification01Icon}
            label={t("home.notifications")}
            onPress={() => pushSubScreen("notifications")}
          />
          {unreadCount > 0 ? (
            <View style={[styles.badge, { backgroundColor: colors.azure }]}>
              <Text style={styles.badgeText}>{unreadCount > 9 ? "9+" : unreadCount}</Text>
            </View>
          ) : null}
        </View>
        <IconButton icon={HelpCircleIcon} label={t("home.help")} onPress={() => router.push("/help" as any)} />
      </View>

      {/* Editorial greeting */}
      <WordCascade
        text={firstName ? `${greeting}, ${firstName}` : greeting}
        style={[styles.headline, { color: colors.text }]}
      />

      {balanceQuery.isError ? (
        <View style={[styles.errorRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.errorText, { color: colors.danger }]}>{t("money.homeBalanceError")}</Text>
        </View>
      ) : null}

      {/* Static balance card — everything visible, no flip */}
      <HomeBalanceCard
        balanceMinor={balanceMinor}
        loading={balanceQuery.isPending}
        accountId={accountId}
        monthInMinor={monthTotals?.inMinor ?? null}
        monthOutMinor={monthTotals?.outMinor ?? null}
      />

      {/* Honest cash notice: agent only, no in-app deposit/withdraw */}
      <View style={[styles.agentRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={[styles.agentIcon, { backgroundColor: "rgba(201,162,75,0.14)" }]}>
          <HugeiconsIcon icon={QrCodeIcon} size={20} color={GOLD} strokeWidth={1.8} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.agentTitle, { color: colors.text }]}>{t("money.homeAgentCash")}</Text>
          <Text style={[styles.agentSub, { color: colors.textMuted }]}>{t("money.homeAgentCashSub")}</Text>
        </View>
      </View>

      {/* Bento actions */}
      <View style={styles.bento}>
        {actions.map((a) => (
          <Pressable
            key={a.label}
            onPress={a.onPress}
            accessibilityRole="button"
            accessibilityLabel={a.label}
            style={({ pressed }) => [
              styles.tile,
              { backgroundColor: colors.surface, borderColor: colors.border },
              pressed && styles.pressed,
            ]}
          >
            <View style={[styles.tileIcon, { backgroundColor: a.tintBg }]}>
              <HugeiconsIcon icon={a.icon} size={22} color={a.tint} strokeWidth={1.8} />
            </View>
            <Text style={[styles.tileLabel, { color: colors.text }]}>{a.label}</Text>
            <Text style={[styles.tileSub, { color: colors.textMuted }]} numberOfLines={2}>{a.sub}</Text>
          </Pressable>
        ))}
      </View>

      {/* Next due — real group dates only */}
      {nextDue ? (
        <View style={[styles.dueCard, { backgroundColor: colors.surface, borderColor: GOLD }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.dueLabel, { color: colors.textMuted }]}>{t("home.nextDue")} · {nextDue.name}</Text>
            {nextDue.amountMinor > 0 ? (
              <Text style={[styles.dueAmount, { color: colors.text }]}>ETB {formatETB(nextDue.amountMinor, 0)}</Text>
            ) : null}
          </View>
          <Countdown
            to={nextDue.at}
            labels={{
              days: t("countdown.days"), hours: t("countdown.hours"),
              minutes: t("countdown.minutes"), seconds: t("countdown.seconds"),
            }}
            liveLabel={t("countdown.dueNow")}
            accessibilityLabel={t("home.nextDue")}
          />
        </View>
      ) : null}

      {/* My groups */}
      <SectionTitle title={t("home.myGroups")} actionLabel={t("home.seeAll")} onAction={() => router.push("/community" as any)} />
      {groupsQuery.isPending ? (
        <SkeletonGroup accessibilityLabel={t("common.loading")} style={{ gap: 12 }}>
          <Skeleton height={118} radius={24} />
          <Skeleton height={118} radius={24} />
        </SkeletonGroup>
      ) : groups.length === 0 ? (
        <EmptyState
          title={t("home.noGroups")}
          description={t("home.noGroupsText")}
          icon={<HugeiconsIcon icon={UserGroupIcon} size={26} color={colors.azure} strokeWidth={1.7} />}
          action={{ label: t("home.exploreGroups"), onPress: () => router.push("/community" as any) }}
        />
      ) : (
        <View style={{ gap: 12 }}>
          {groups.map((g: any, i: number) => {
            const contribution = Number(g?.cycle_minor ?? g?.contribution_minor ?? 0) || 0;
            const status = String(g?.status ?? g?.cycle?.status ?? "ACTIVE").toUpperCase();
            const paid = Number(g?.cycle?.paid);
            const total = Number(g?.cycle?.total);
            const hasCycle = Number.isFinite(paid) && Number.isFinite(total) && total > 0;
            const cycleNumber = Number(g?.cycle?.number);
            const people = Array.isArray(g?.members)
              ? g.members
                  .filter((m: any) => m && (m.name || m.full_name))
                  .map((m: any, j: number) => ({
                    id: String(m.user_id ?? m.id ?? j),
                    name: String(m.name ?? m.full_name),
                  }))
              : [];
            return (
              <Pressable
                key={g?.group_id ?? g?.id ?? `group-${i}`}
                onPress={() => router.push("/community" as any)}
                accessibilityRole="button"
                accessibilityLabel={g?.name || "Iqub"}
                style={({ pressed }) => [
                  styles.groupCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                  pressed && styles.pressed,
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.groupName, { color: colors.text }]} numberOfLines={1}>
                    {g?.name || "Iqub"}
                  </Text>
                  <Text style={[styles.groupMeta, { color: colors.textMuted }]}>
                    {contribution > 0 ? `ETB ${formatETB(contribution, 0)}` : ""}
                    {hasCycle ? `${contribution > 0 ? " · " : ""}${t("money.homePaidOf", { paid, total })}` : ""}
                  </Text>
                  <View style={styles.groupFoot}>
                    {people.length > 0 ? (
                      <AvatarStack people={people} max={4} size={28} ringColor={colors.surface} />
                    ) : (
                      <StatusPill
                        label={status === "ACTIVE" ? t("common.active") : status}
                        tone={status === "ACTIVE" ? "success" : "neutral"}
                      />
                    )}
                  </View>
                </View>
                {hasCycle ? (
                  <DonutChart
                    size={86}
                    thickness={10}
                    legend={false}
                    accessibilityLabel={t("money.homePaidOf", { paid, total })}
                    centerLabel={Number.isFinite(cycleNumber) && cycleNumber > 0
                      ? t("money.homeCycle", { number: cycleNumber })
                      : t("home.contribution")}
                    formatValue={() => `${paid}/${total}`}
                    data={[
                      { label: t("money.homePaidOf", { paid, total }), value: paid, color: colors.azure },
                      { label: t("home.nextCollection"), value: Math.max(total - paid, 0), color: colors.track },
                    ]}
                  />
                ) : (
                  <View style={[styles.groupIcon, { backgroundColor: colors.azureSoft }]}>
                    <HugeiconsIcon icon={UserGroupIcon} size={24} color={colors.azure} strokeWidth={1.8} />
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>
      )}

      {/* Recent activity */}
      <SectionTitle title={t("home.recent")} actionLabel={t("home.viewAll")} onAction={() => router.push("/(tabs)/transactions" as any)} />
      {entriesQuery.isPending ? (
        <SkeletonGroup accessibilityLabel={t("common.loading")} style={{ gap: 10 }}>
          <Skeleton height={54} radius={16} />
          <Skeleton height={54} radius={16} />
          <Skeleton height={54} radius={16} />
        </SkeletonGroup>
      ) : entries.length === 0 ? (
        <EmptyState title={t("home.noTransactions")} description={t("home.noTransactionsText")} />
      ) : (
        <View style={[styles.timelineCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Timeline
            events={entries.map((e) => ({
              key: e.id,
              title: `${e.counterparty || t(txnTitleKey(e))}  ·  ${e.direction === "C" ? "+" : "−"}ETB ${formatETB(e.amount_minor)}`,
              time: entryDate(e.created_at, t("common.today")),
              description: e.direction === "C" ? t("common.received") : t("common.sent"),
              state: "done" as const,
            }))}
          />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  // Clearance so nothing sits behind the floating Liquid Tabs.
  content: { paddingBottom: 140 },
  topBar: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: {
    width: 48, height: 48, borderRadius: 24, borderWidth: 1.5,
    alignItems: "center", justifyContent: "center",
  },
  avatarText: { fontSize: 16, fontWeight: "800", letterSpacing: 0.4 },
  topName: { fontSize: 16, fontWeight: "800", letterSpacing: -0.3 },
  topSub: { fontSize: 12.5, marginTop: 1 },
  badge: {
    position: "absolute", top: -4, right: -4, minWidth: 19, height: 19, borderRadius: 10,
    alignItems: "center", justifyContent: "center", paddingHorizontal: 5,
  },
  badgeText: { color: "#FFFFFF", fontSize: 11, fontWeight: "800" },
  headline: { fontSize: 30, fontWeight: "800", letterSpacing: -0.8, marginTop: 22, marginBottom: 18 },
  errorRow: { borderWidth: 1, borderRadius: 16, padding: 14, marginBottom: 14 },
  errorText: { fontSize: 13.5, fontWeight: "700" },
  agentRow: {
    flexDirection: "row", alignItems: "center", gap: 14,
    borderWidth: 1, borderRadius: 22, padding: 16, marginTop: 14,
  },
  agentIcon: { width: 44, height: 44, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  agentTitle: { fontSize: 15, fontWeight: "800" },
  agentSub: { fontSize: 12.5, lineHeight: 17, marginTop: 2 },
  bento: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 14 },
  tile: {
    flexBasis: "47%", flexGrow: 1, borderWidth: 1, borderRadius: 24, padding: 18, minHeight: 132,
  },
  pressed: { opacity: 0.82 },
  tileIcon: { width: 46, height: 46, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  tileLabel: { fontSize: 16.5, fontWeight: "800", marginTop: 14 },
  tileSub: { fontSize: 12.5, lineHeight: 16, marginTop: 3 },
  dueCard: {
    flexDirection: "row", alignItems: "center", gap: 14,
    borderWidth: 1, borderRadius: 24, padding: 18, marginTop: 14,
  },
  dueLabel: { fontSize: 12.5, fontWeight: "700" },
  dueAmount: { fontSize: 22, fontWeight: "800", marginTop: 4 },
  groupCard: {
    flexDirection: "row", alignItems: "center", gap: 16,
    borderWidth: 1, borderRadius: 24, padding: 18,
  },
  groupName: { fontSize: 17, fontWeight: "800", letterSpacing: -0.3 },
  groupMeta: { fontSize: 13, marginTop: 4 },
  groupFoot: { marginTop: 14, alignItems: "flex-start" },
  groupIcon: { width: 56, height: 56, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  timelineCard: { borderRadius: 24, borderWidth: 1, padding: 18 },
});
