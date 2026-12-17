/**
 * Mesob user home — Kinetik redesign Phase 1.
 * Decluttered: greeting, Flip Ledger balance (Ripple Field, hide/show,
 * account + QR + month in/out on the back), 4 actions, next-due countdown,
 * groups preview, recent transactions. Same API queries as before:
 * /ledger/accounts/:id/balance, /iqub/groups, /ledger/accounts/:id/entries,
 * unread notifications. No fake data.
 */
import React, { useCallback, useMemo, useState } from "react";
import { Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react-native";
import {
  Add01Icon, ArrowDownRight01Icon, ArrowUpRight01Icon, Copy01Icon, EyeIcon,
  EyeOffIcon, HelpCircleIcon, Invoice01Icon, Notification01Icon, SentIcon,
  UserGroupIcon, Wallet01Icon,
} from "@hugeicons/core-free-icons";
import * as Clipboard from "expo-clipboard";
import QRCode from "react-native-qrcode-svg";
import { apiFetch } from "../../../../src/api/client";
import { useUnreadNotificationsCount } from "../../../../src/api/notification";
import { useAuthStore } from "../../../../src/lib/authStore";
import { useNav } from "../navigation/NavContext";
import { useKinetikTheme } from "../../../../src/lib/kinetik/tokens/theme";
import { FlipLedger } from "../../../../src/components/kinetik/flip-ledger";
import { RippleField } from "../../../../src/components/kinetik/ripple-field";
import { CountBadge } from "../../../../src/components/kinetik/count-badge";
import { Countdown } from "../../../../src/components/kinetik/countdown";
import { AvatarStack } from "../../../../src/components/kinetik/avatar-stack";
import { Timeline } from "../../../../src/components/kinetik/timeline";
import { EmptyState } from "../../../../src/components/kinetik/empty-state";
import { Skeleton, SkeletonGroup } from "../../../../src/components/kinetik/skeleton-sweep";
import { NoticeBar } from "../../../../src/components/kinetik/notice-bar";
import {
  Avatar, IconButton, Screen, SectionTitle, StatusPill, formatETB, useToast,
} from "../../../../src/components/mesob";
import { useT } from "../../../../src/i18n";

interface BalanceResponse { data: { account_id: string; balance_minor: number; currency: string; as_of: string } }
interface Entry {
  id: string; direction: "D" | "C"; amount_minor: number;
  currency?: string; type?: string; counterparty?: string; created_at: string;
}
interface EntriesResponse { data: Entry[] }

function txnTitle(e: Entry): string {
  if (e.counterparty) return e.counterparty;
  const credit = e.direction === "C";
  switch (e.type) {
    case "LOAN_REPAYMENT": return "Loan repayment";
    case "LOAN_DISBURSEMENT": return "Loan disbursement";
    case "IQUB_CONTRIBUTION": return "Iqub contribution";
    case "IDDIR_PAYMENT": return "Iddir premium";
    case "CASH_IN": return "Agent cash in";
    case "CASH_OUT": return "Agent cash out";
    case "MERCHANT_PAYMENT": return "Merchant payment";
    case "BILL_PAYMENT": return "Bill payment";
    default: return credit ? "Money received" : "Money sent";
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
  const toast = useToast();
  const { user } = useAuthStore();
  const { push: pushSubScreen } = useNav();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  const [visible, setVisible] = useState(true);
  const [flipped, setFlipped] = useState(false);

  const { data: unreadData } = useUnreadNotificationsCount();
  const unreadCount = unreadData?.data?.count || 0;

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

  // Month in/out from the real entries we have (labelled this month only when
  // every shown entry is from this month; otherwise hidden, never faked).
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
      groupsQuery.refetch(), entriesQuery.refetch(),
      queryClient.refetchQueries({ queryKey: ["balance"] }),
      queryClient.refetchQueries({ queryKey: ["notifications"] }),
    ]);
    setRefreshing(false);
  }, [groupsQuery, entriesQuery, queryClient]);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? t("home.goodMorning") : hour < 18 ? t("home.goodAfternoon") : t("home.goodEvening");
  const displayName = user?.msisdn ? `+${user.msisdn.replace(/^\+/, "")}` : "Mesob";

  const actions: { label: string; icon: IconSvgElement; onPress: () => void }[] = [
    { label: t("home.send"), icon: SentIcon, onPress: () => pushSubScreen("send-money") },
    { label: t("home.add"), icon: Add01Icon, onPress: () => pushSubScreen("merchant") },
    { label: t("home.withdraw"), icon: Wallet01Icon, onPress: () => pushSubScreen("send-money") },
    { label: t("home.pay"), icon: Invoice01Icon, onPress: () => pushSubScreen("pay-bills") },
  ];

  const cardFace = (back: boolean) => (
    <RippleField
      accentColor={colors.ice}
      style={[styles.card, { backgroundColor: colors.ember }]}
    >
      <View style={styles.cardInner}>
        {!back ? (
          <>
            <View style={styles.cardTop}>
              <Text style={[styles.cardLabel, { color: colors.onEmber }]}>{t("totalBalance").toUpperCase()}</Text>
              <Pressable
                onPress={() => setVisible((v) => !v)}
                accessibilityRole="button"
                accessibilityLabel={visible ? t("home.hideBalance") : t("home.showBalance")}
                hitSlop={12}
                style={styles.eyeBtn}
              >
                <HugeiconsIcon icon={visible ? EyeIcon : EyeOffIcon} size={20} color={colors.onEmber} strokeWidth={1.8} />
              </Pressable>
            </View>
            {balanceQuery.isPending ? (
              <SkeletonGroup accessibilityLabel={t("common.loading")}>
                <Skeleton width="62%" height={40} radius={12} />
              </SkeletonGroup>
            ) : (
              <Text style={[styles.balance, { color: colors.onEmber }]} numberOfLines={1} adjustsFontSizeToFit>
                {visible ? `ETB ${formatETB(balanceMinor)}` : "ETB ••••••"}
              </Text>
            )}
            <Text style={[styles.cardHint, { color: colors.onEmber }]}>{t("home.tapToFlip")}</Text>
          </>
        ) : (
          <>
            <View style={styles.cardBackRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.cardLabel, { color: colors.onEmber }]}>{t("home.account").toUpperCase()}</Text>
                <Text style={[styles.accountId, { color: colors.onEmber }]} numberOfLines={1}>
                  {accountId || "—"}
                </Text>
                <Pressable
                  onPress={async () => {
                    if (!accountId) return;
                    await Clipboard.setStringAsync(accountId);
                    toast.show({ title: t("home.copied"), tone: "success" });
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={t("home.copyAccount")}
                  style={styles.copyBtn}
                >
                  <HugeiconsIcon icon={Copy01Icon} size={15} color={colors.onEmber} strokeWidth={1.9} />
                  <Text style={[styles.copyText, { color: colors.onEmber }]}>{t("home.copyAccount")}</Text>
                </Pressable>
                {monthTotals ? (
                  <View style={styles.monthRow}>
                    <View>
                      <Text style={[styles.cardHint, { color: colors.onEmber }]}>{t("home.moneyIn")} · {t("home.thisMonth")}</Text>
                      <Text style={[styles.monthValue, { color: colors.onEmber }]}>ETB {formatETB(monthTotals.inMinor, 0)}</Text>
                    </View>
                    <View>
                      <Text style={[styles.cardHint, { color: colors.onEmber }]}>{t("home.moneyOut")} · {t("home.thisMonth")}</Text>
                      <Text style={[styles.monthValue, { color: colors.onEmber }]}>ETB {formatETB(monthTotals.outMinor, 0)}</Text>
                    </View>
                  </View>
                ) : null}
              </View>
              {accountId ? (
                <View style={styles.qrWrap}>
                  <QRCode value={accountId} size={76} backgroundColor="#FFFFFF" color="#0B1738" />
                </View>
              ) : null}
            </View>
          </>
        )}
      </View>
    </RippleField>
  );

  return (
    <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.ember} colors={[colors.ember]} />}>
      {/* Greeting */}
      <View style={styles.header}>
        <Avatar name={displayName} size={46} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.hello, { color: colors.textMuted }]}>{greeting}</Text>
          <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>{displayName}</Text>
        </View>
        <IconButton
          icon={Notification01Icon}
          label={t("home.notifications")}
          onPress={() => pushSubScreen("notifications")}
          badge={unreadCount > 0 ? (
            <View style={styles.badgePos}>
              <CountBadge count={unreadCount} max={9}><View /></CountBadge>
            </View>
          ) : undefined}
        />
        <IconButton icon={HelpCircleIcon} label={t("home.help")} onPress={() => router.push("/help" as any)} />
      </View>

      {balanceQuery.isError ? (
        <NoticeBar
          messages={[{ text: "Balance could not load. Pull to refresh." }]}
          style={{ marginBottom: 14 }}
        />
      ) : null}

      <FlipLedger
        front={cardFace(false)}
        back={cardFace(true)}
        flipped={flipped}
        onFlippedChange={setFlipped}
        accessibilityLabel={t("totalBalance")}
        faceStyle={styles.face}
      />

      {/* 4 actions */}
      <View style={styles.actions}>
        {actions.map((a) => (
          <Pressable key={a.label} onPress={a.onPress} accessibilityRole="button" accessibilityLabel={a.label} style={styles.action}>
            <View style={[styles.actionIcon, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <HugeiconsIcon icon={a.icon} size={23} color={colors.azure} strokeWidth={1.8} />
            </View>
            <Text style={[styles.actionLabel, { color: colors.text }]}>{a.label}</Text>
          </Pressable>
        ))}
      </View>

      {/* Next due */}
      {nextDue ? (
        <View style={[styles.dueCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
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

      {/* Groups */}
      <SectionTitle title={t("home.myGroups")} actionLabel={t("home.seeAll")} onAction={() => router.push("/community" as any)} />
      {groupsQuery.isPending ? (
        <SkeletonGroup accessibilityLabel={t("common.loading")} style={{ gap: 10 }}>
          <Skeleton height={76} radius={18} />
          <Skeleton height={76} radius={18} />
        </SkeletonGroup>
      ) : groups.length === 0 ? (
        <EmptyState
          title={t("home.noGroups")}
          description={t("home.noGroupsText")}
          icon={<HugeiconsIcon icon={UserGroupIcon} size={26} color={colors.azure} strokeWidth={1.7} />}
          action={{ label: t("home.exploreGroups"), onPress: () => router.push("/community" as any) }}
        />
      ) : (
        <View style={{ gap: 10 }}>
          {groups.map((g: any, i: number) => {
            const memberCount = Number(g?.member_count ?? g?.members_count ?? g?.current_members ?? g?.member_limit ?? 0) || 0;
            const contribution = Number(g?.cycle_minor ?? g?.contribution_minor ?? 0) || 0;
            const status = String(g?.status ?? g?.cycle?.status ?? "ACTIVE").toUpperCase();
            const members: any[] = Array.isArray(g?.members) ? g.members : [];
            return (
              <Pressable
                key={g?.group_id ?? g?.id ?? `group-${i}`}
                onPress={() => router.push("/community" as any)}
                accessibilityRole="button"
                style={[styles.groupRow, { backgroundColor: colors.surface, borderColor: colors.border }]}
              >
                <View style={[styles.groupIcon, { backgroundColor: colors.azureSoft }]}>
                  <HugeiconsIcon icon={UserGroupIcon} size={21} color={colors.azure} strokeWidth={1.8} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.groupName, { color: colors.text }]} numberOfLines={1}>{g?.name || "Iqub"}</Text>
                  <Text style={[styles.groupMeta, { color: colors.textMuted }]}>
                    {memberCount} {memberCount === 1 ? t("home.member") : t("home.members")}
                    {contribution > 0 ? ` · ETB ${formatETB(contribution, 0)}` : ""}
                  </Text>
                </View>
                {members.length > 0 ? (
                  <AvatarStack
                    size={30}
                    people={members.map((m: any, j: number) => ({
                      id: String(m?.user_id ?? m?.id ?? j),
                      name: String(m?.name ?? m?.full_name ?? m?.msisdn ?? "?"),
                    }))}
                  />
                ) : (
                  <StatusPill label={status === "ACTIVE" ? t("common.active") : status} tone={status === "ACTIVE" ? "success" : "neutral"} />
                )}
              </Pressable>
            );
          })}
        </View>
      )}

      {/* Recent */}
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
              title: `${txnTitle(e)}  ·  ${e.direction === "C" ? "+" : "−"}ETB ${formatETB(e.amount_minor)}`,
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
  header: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 18 },
  hello: { fontSize: 13, fontWeight: "600" },
  name: { fontSize: 17, fontWeight: "800", letterSpacing: -0.3, marginTop: 1 },
  badgePos: { position: "absolute", top: -4, right: -4 },
  face: { padding: 0, backgroundColor: "transparent" },
  card: { borderRadius: 28, overflow: "hidden", minHeight: 196 },
  cardInner: { padding: 22, minHeight: 196, justifyContent: "space-between" },
  cardTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  cardLabel: { fontSize: 11.5, fontWeight: "800", letterSpacing: 1.1, opacity: 0.85 },
  eyeBtn: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.16)" },
  balance: { fontSize: 38, fontWeight: "800", letterSpacing: -0.8, marginTop: 14 },
  cardHint: { fontSize: 12, fontWeight: "600", opacity: 0.8, marginTop: 10 },
  cardBackRow: { flexDirection: "row", gap: 16, alignItems: "flex-start" },
  accountId: { fontSize: 15, fontWeight: "700", marginTop: 8 },
  copyBtn: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 10, alignSelf: "flex-start", backgroundColor: "rgba(255,255,255,0.16)", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  copyText: { fontSize: 12.5, fontWeight: "700" },
  monthRow: { flexDirection: "row", gap: 22, marginTop: 16 },
  monthValue: { fontSize: 16, fontWeight: "800", marginTop: 2 },
  qrWrap: { backgroundColor: "#FFFFFF", borderRadius: 14, padding: 8 },
  actions: { flexDirection: "row", justifyContent: "space-between", marginTop: 20, paddingHorizontal: 4 },
  action: { alignItems: "center", gap: 8, width: 72 },
  actionIcon: { width: 58, height: 58, borderRadius: 20, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  actionLabel: { fontSize: 13, fontWeight: "700" },
  dueCard: { flexDirection: "row", alignItems: "center", gap: 14, borderRadius: 20, borderWidth: 1, padding: 16, marginTop: 22 },
  dueLabel: { fontSize: 12.5, fontWeight: "700" },
  dueAmount: { fontSize: 20, fontWeight: "800", marginTop: 4 },
  groupRow: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 18, borderWidth: 1, padding: 14 },
  groupIcon: { width: 44, height: 44, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  groupName: { fontSize: 15.5, fontWeight: "800" },
  groupMeta: { fontSize: 12.5, marginTop: 2 },
  timelineCard: { borderRadius: 20, borderWidth: 1, padding: 16 },
});
