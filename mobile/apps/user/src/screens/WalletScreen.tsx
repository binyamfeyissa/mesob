/**
 * Mesob user home.
 * Sticky blurred top bar (avatar, bell, help) over scrolling content,
 * clean balance card (no account/QR section), the
 * 4-button row (Cash In / Cash Out / Iqub / Iddir), next-due countdown
 * from real group dates, My Groups as Agenda-style cards (the same
 * IqubGroupCard as the Groups page), recent activity Timeline.
 * Cash In/Out open distinct deck flows (Telebirr/CBE/Agent channels,
 * typed amount, PIN; QR is Agent Cash Out only). No fake success.
 * No person-to-person payment entry.
 * Queries preserved: /identity/me (shared "profile" cache),
 * /ledger/accounts/:id/balance, /iqub/groups,
 * /ledger/accounts/:id/entries, unread notifications. No fake data.
 */
import React, { useCallback, useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { BlurView } from "expo-blur";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react-native";
import {
  ArrowDownLeft01Icon, ArrowUpRight01Icon, HelpCircleIcon,
  Invoice01Icon, Notification01Icon, Shield01Icon, UserGroupIcon, UserIcon,
} from "@hugeicons/core-free-icons";
import { apiFetch } from "../../../../src/api/client";
import { useUnreadNotificationsCount } from "../../../../src/api/notification";
import { useAuthStore } from "../../../../src/lib/authStore";
import { useNav } from "../navigation/NavContext";
import { useKinetikTheme } from "../../../../src/lib/kinetik/tokens/theme";
import { Countdown } from "../../../../src/components/kinetik/countdown";
import { EmptyState } from "../../../../src/components/kinetik/empty-state";
import { Skeleton, SkeletonGroup } from "../../../../src/components/kinetik/skeleton-sweep";
import { Timeline } from "../../../../src/components/kinetik/timeline";
import { HomeBalanceCard } from "../../../../src/features/wallet/HomeBalanceCard";
import { IconButton, MesobRow, SectionTitle, formatETB } from "../../../../src/components/mesob";
import { IqubGroupCard } from "../../../../src/features/iqub/IqubGroupCard";
import { transactionParams } from "../../../../src/features/wallet/TransactionList";
import { useMesobScheme } from "../../../../src/theme/mesob";
import { useT } from "../../../../src/i18n";

const GOLD = "#A97B14";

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

export function WalletScreen() {
  const t = useT();
  const { colors } = useKinetikTheme();
  const { scheme } = useMesobScheme();
  const insets = useSafeAreaInsets();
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

  // The 4-button row under the balance card.
  const actions: { label: string; icon: IconSvgElement; tint: string; tintBg: string; onPress: () => void }[] = [
    {
      label: t("cashIn"), icon: ArrowDownLeft01Icon,
      tint: colors.azure, tintBg: colors.azureSoft,
      onPress: () => pushSubScreen("cash-in"),
    },
    {
      label: t("cashOut"), icon: ArrowUpRight01Icon,
      tint: GOLD, tintBg: "rgba(201,162,75,0.14)",
      onPress: () => pushSubScreen("cash-out"),
    },
    {
      label: t("activity.iqub"), icon: UserGroupIcon,
      tint: colors.azure, tintBg: colors.azureSoft,
      onPress: () => router.push({ pathname: "/community", params: { segment: "iqub" } } as any),
    },
    {
      label: t("activity.iddir"), icon: Shield01Icon,
      tint: GOLD, tintBg: "rgba(201,162,75,0.14)",
      onPress: () => router.push({ pathname: "/community", params: { segment: "iddir" } } as any),
    },
  ];

  const barHeight = insets.top + 62;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.azure} colors={[colors.azure]} />}
        contentContainerStyle={{
          paddingTop: barHeight + 14,
          paddingHorizontal: 20,
          paddingBottom: insets.bottom + 140,
        }}
      >
      {balanceQuery.isError ? (
        <View style={[styles.errorRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.errorText, { color: colors.danger }]}>{t("money.homeBalanceError")}</Text>
        </View>
      ) : null}

      {/* Static balance card — everything visible, no flip */}
      <HomeBalanceCard
        balanceMinor={balanceMinor}
        loading={balanceQuery.isPending}
        monthInMinor={monthTotals?.inMinor ?? null}
        monthOutMinor={monthTotals?.outMinor ?? null}
      />

      {/* 4-button row: Cash In, Cash Out, Iqub, Iddir */}
      <View style={styles.actionRow}>
        {actions.map((a) => (
          <Pressable
            key={a.label}
            onPress={a.onPress}
            accessibilityRole="button"
            accessibilityLabel={a.label}
            style={({ pressed }) => [styles.action, pressed && styles.pressed]}
          >
            <View style={[styles.actionIcon, { backgroundColor: a.tintBg, borderColor: colors.border }]}>
              <HugeiconsIcon icon={a.icon} size={23} color={a.tint} strokeWidth={1.9} />
            </View>
            <Text style={[styles.actionLabel, { color: colors.text }]} numberOfLines={1}>
              {a.label}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={{ marginTop: 14 }}>
        <MesobRow icon={Invoice01Icon} title={t("money.payBills")} subtitle={t("money.payBillsSub")} onPress={() => pushSubScreen("pay-bills")} />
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
          <Skeleton height={156} radius={24} />
          <Skeleton height={156} radius={24} />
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
          {groups.map((g: any, i: number) => (
            <IqubGroupCard
              key={g?.group_id ?? g?.id ?? `group-${i}`}
              item={g}
              index={i}
              onPress={() =>
                router.push({ pathname: "/community", params: { segment: "iqub" } } as any)
              }
            />
          ))}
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
              onPress: () => router.push({ pathname: "/transaction", params: transactionParams(e) } as any),
            }))}
          />
        </View>
      )}
      </ScrollView>

      {/* Sticky top bar: content scrolls under the blur. */}
      <BlurView
        intensity={48}
        tint={scheme === "dark" ? "dark" : "light"}
        style={[styles.stickyBar, { paddingTop: insets.top, borderBottomColor: colors.border }]}
      >
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, {
            backgroundColor: scheme === "dark" ? "rgba(10,10,10,0.55)" : "rgba(255,255,255,0.55)",
          }]}
        />
        <View style={styles.topBar}>
          <Pressable
            onPress={() => router.push("/(tabs)/profile" as any)}
            accessibilityRole="button"
            accessibilityLabel={displayName}
            style={[styles.avatar, { backgroundColor: colors.azureSoft }]}
          >
            <HugeiconsIcon icon={UserIcon} size={23} color={colors.azure} strokeWidth={1.8} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={[styles.topName, { color: colors.text }]} numberOfLines={1}>{displayName}</Text>
            {fullName && msisdn ? (
              <Text style={[styles.topSub, { color: colors.textMuted }]} numberOfLines={1}>
                {`+${msisdn.replace(/^\+/, "")}`}
              </Text>
            ) : null}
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
      </BlurView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  stickyBar: {
    position: "absolute", top: 0, left: 0, right: 0, zIndex: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  topBar: {
    flexDirection: "row", alignItems: "center", gap: 12,
    height: 62, paddingHorizontal: 20,
  },
  avatar: {
    width: 44, height: 44, borderRadius: 22,
    alignItems: "center", justifyContent: "center",
  },
  topName: { fontSize: 16, fontWeight: "800", letterSpacing: -0.3 },
  topSub: { fontSize: 12.5, marginTop: 1 },
  badge: {
    position: "absolute", top: -4, right: -4, minWidth: 19, height: 19, borderRadius: 10,
    alignItems: "center", justifyContent: "center", paddingHorizontal: 5,
  },
  badgeText: { color: "#FFFFFF", fontSize: 11, fontWeight: "800" },
  errorRow: { borderWidth: 1, borderRadius: 16, padding: 14, marginBottom: 14 },
  errorText: { fontSize: 13.5, fontWeight: "700" },
  // 390px: content 350, 4 actions with 3 gaps of 10 -> 80 each.
  actionRow: { flexDirection: "row", gap: 10, marginTop: 18 },
  action: { flex: 1, alignItems: "center", gap: 8 },
  actionIcon: {
    width: 58, height: 58, borderRadius: 29, borderWidth: 1,
    alignItems: "center", justifyContent: "center",
  },
  actionLabel: { fontSize: 12.5, fontWeight: "700", textAlign: "center" },
  pressed: { opacity: 0.82 },
  dueCard: {
    flexDirection: "row", alignItems: "center", gap: 14,
    borderWidth: 1, borderRadius: 24, padding: 18, marginTop: 14,
  },
  dueLabel: { fontSize: 12.5, fontWeight: "700" },
  dueAmount: { fontSize: 22, fontWeight: "800", marginTop: 4 },
  timelineCard: { borderRadius: 24, borderWidth: 1, padding: 18 },
});
