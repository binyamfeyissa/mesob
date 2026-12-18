/**
 * Iqub group detail.
 * Standard PageHeader (back/title/right pill, no parallax hero), hero art
 * banner, Agenda-style next-collection card with Countdown + TipBubble
 * due amount, StepsBar pool data card (collected vs still to collect,
 * k-format, coin knob — no donut), MonthCalendar schedule, Timeline
 * cycle, members card (avatar stack + avatar-add, quiet invite), invite
 * CopyChip, MorphSheet contribute (MoneyField summary -> PIN ->
 * StatusButton -> Confetti on success). All queries/mutations/payloads
 * preserved exactly. Contribution amount is fixed by the group (payload
 * has no amount field).
 */
import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Clipboard from "expo-clipboard";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HugeiconsIcon } from "@hugeicons/react-native";
import {
  Delete01Icon, SentIcon, Share01Icon, UserGroupIcon,
} from "@hugeicons/core-free-icons";
import { apiFetch } from "../../api/client";
import { useAuthStore } from "../../lib/authStore";
import { generateCaptureKey } from "../../sync/idempotency";
import { verifyPin } from "../../utils/pin";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { ConfettiBurst } from "../../components/kinetik/confetti-burst";
import { CopyChip } from "../../components/kinetik/copy-chip";
import { EmptyState } from "../../components/kinetik/empty-state";
import { MoneyField } from "../../components/kinetik/money-field";
import { MonthCalendar } from "../../components/kinetik/month-calendar";
import { MorphSheet } from "../../components/kinetik/morph-sheet";
import { NoticeBar } from "../../components/kinetik/notice-bar";
import { PopDialog } from "../../components/kinetik/pop-dialog";
import { Skeleton, SkeletonGroup } from "../../components/kinetik/skeleton-sweep";
import { StatusButton, type ButtonStatus } from "../../components/kinetik/status-button";
import { SwipeRow } from "../../components/kinetik/swipe-row";
import { Timeline } from "../../components/kinetik/timeline";
import { TwoStepButton } from "../../components/kinetik/two-step-button";
import {
  Avatar, Card, PageHeader, PhoneField, PinDots, PinPad,
  StatusPill, formatETB, isValidEthiopianMobile, toMsisdn, useToast,
} from "../../components/mesob";
import {
  MembersCard, NextCollectionCard, PoolStepsCard, kETB,
} from "../groups/GroupDetailCards";
import { useT } from "../../i18n";
import { WinModal } from "./WinModal";

export interface IqubGroupData {
  group_id: string;
  name: string;
  cycle_minor: number;
  frequency: string;
  member_limit: number;
  leader_id?: string;
  status?: string;
  rotation_number: number;
  join_code?: string;
  last_payout_member?: string;
  cycle?: {
    id: string;
    number: number;
    paid: number;
    total: number;
    next_payout_member: string;
    due_date: string;
  };
}

interface MemberRow {
  membership_id: string;
  user_id: string;
  payout_order: number;
  cycle_state: string;
  debt_minor: number;
  name?: string;
}

interface Props {
  group: IqubGroupData;
  currentUserId: string;
  onBack: () => void;
}

function isPaidState(state: string): boolean {
  return state === "PAID" || state === "RECEIVED";
}

export function IqubGroupDetail({ group: initialGroup, currentUserId, onBack }: Props) {
  const t = useT();
  const toast = useToast();
  const { colors } = useKinetikTheme();
  const insets = useSafeAreaInsets();
  const [contributing, setContributing] = useState(false);
  const [inviteVisible, setInviteVisible] = useState(false);
  const [inviteChoiceVisible, setInviteChoiceVisible] = useState(false);
  const [invitePhone, setInvitePhone] = useState("");
  const [removeTarget, setRemoveTarget] = useState<{ id: string; label: string } | null>(null);
  const [payOpen, setPayOpen] = useState(false);
  const [payStep, setPayStep] = useState<"amount" | "pin">("amount");
  const [pin, setPin] = useState("");
  const [pinError, setPinError] = useState(false);
  const [payStatus, setPayStatus] = useState<ButtonStatus>("idle");
  const [burst, setBurst] = useState(0);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);

  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  const { data: liveGroupData, refetch: refetchGroup } = useQuery({
    queryKey: ["iqub-group", initialGroup.group_id],
    queryFn: () => apiFetch<{ data: any }>(`/iqub/groups/${initialGroup.group_id}`),
    initialData: { data: initialGroup } as any,
  });
  const group: IqubGroupData = liveGroupData?.data || initialGroup;
  const isLeader = group.leader_id === currentUserId || group.leader_id === user?.userId;
  const isAgent = user?.role === "AGENT";

  const {
    data: membersData,
    isLoading: membersLoading,
    refetch: refetchMembers,
  } = useQuery({
    queryKey: ["iqub-members", group.group_id],
    queryFn: () => apiFetch<{ data: MemberRow[] }>(`/iqub/groups/${group.group_id}/members`),
  });
  const members = membersData?.data ?? [];
  const sortedMembers = useMemo(
    () => [...members].sort((a, b) => a.payout_order - b.payout_order),
    [members]
  );
  const people = sortedMembers
    .filter((m) => m.name)
    .map((m, i) => ({ id: String(m.user_id ?? i), name: String(m.name) }));

  const cycle = group.cycle;
  const hasCycle = Boolean(cycle?.id);
  const cyclePaid = cycle?.paid ?? 0;
  const cycleTotal = cycle?.total ?? group.member_limit;
  const progressPercent =
    cycleTotal > 0 ? Math.min(100, Math.max(0, (cyclePaid / cycleTotal) * 100)) : 0;
  const isMember = members.some(
    (m) => m.user_id === currentUserId || m.user_id === user?.userId
  );
  const myMember = members.find(
    (m) => m.user_id === currentUserId || m.user_id === user?.userId
  );
  const myDebtMinor = myMember?.debt_minor || 0;
  const hasPaidCurrentCycle = myMember?.cycle_state ? isPaidState(myMember.cycle_state) : false;
  const paidMembers = sortedMembers.filter((m) => isPaidState(m.cycle_state)).length;
  const payAmountMinor = myDebtMinor > 0 ? myDebtMinor : group.cycle_minor;
  const dueDate = cycle?.due_date ? new Date(cycle.due_date) : null;
  const dueValid = dueDate && !Number.isNaN(dueDate.getTime());
  const collectedMinor = group.cycle_minor * Math.min(cyclePaid, cycleTotal);
  const remainingMinor = group.cycle_minor * Math.max(0, cycleTotal - cyclePaid);

  const [showWinModal, setShowWinModal] = useState(false);
  const isCurrentWinner = hasCycle
    ? cycle?.next_payout_member === (currentUserId || user?.userId)
    : group.last_payout_member === (currentUserId || user?.userId);
  const roundNumber = hasCycle
    ? ((cycle!.number - 1) % group.member_limit) + 1
    : group.rotation_number > 0
      ? ((group.rotation_number - 1) % group.member_limit) + 1
      : 1;

  useEffect(() => {
    async function checkWinStatus() {
      if (isCurrentWinner && (!hasCycle || progressPercent === 100)) {
        const cycleNum = hasCycle ? cycle?.number : group.rotation_number;
        const key = `iqub-win-${group.group_id}-${group.rotation_number}-${cycleNum}`;
        const dismissed = await AsyncStorage.getItem(key);
        if (dismissed !== "true") setShowWinModal(true);
      }
    }
    checkWinStatus();
  }, [isCurrentWinner, progressPercent, group.group_id, group.rotation_number, cycle?.number, hasCycle]);

  const handleCloseWinModal = async () => {
    setShowWinModal(false);
    const key = `iqub-win-${group.group_id}-${group.rotation_number}-${cycle?.number}`;
    await AsyncStorage.setItem(key, "true");
  };

  const startMutation = useMutation({
    mutationFn: async () => {
      await apiFetch(`/iqub/groups/${group.group_id}/start`, { method: "POST" });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["iqub-group", group.group_id] });
      queryClient.invalidateQueries({ queryKey: ["iqub-groups"] });
    },
    onError: (error: any) => {
      toast.show({ title: t("groups.startFailed"), description: error?.message || t("groups.unknownError"), tone: "danger" });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: async () => {
      await apiFetch(`/iqub/groups/${group.group_id}/cancel`, { method: "POST" });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["iqub-groups"] });
      onBack();
    },
    onError: (error: any) => {
      toast.show({ title: t("groups.cancelFailed"), description: error?.message || t("groups.unknownError"), tone: "danger" });
    },
  });

  const restartMutation = useMutation({
    mutationFn: async () => {
      await apiFetch(`/iqub/groups/${group.group_id}/restart`, { method: "POST" });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["iqub-groups"] });
      onBack();
    },
    onError: (error: any) => {
      toast.show({ title: t("groups.restartFailed"), description: error?.message || t("groups.unknownError"), tone: "danger" });
    },
  });

  function handleContribute() {
    if (!group.cycle?.id) {
      toast.show({ title: t("groups.noCycle"), description: t("groups.noCycleText"), tone: "warning" });
      return;
    }
    setPayStep("amount");
    setPayStatus("idle");
    setPin("");
    setPinError(false);
    setPayOpen(true);
  }

  async function executeContribution() {
    setContributing(true);
    setPayStatus("loading");
    try {
      await apiFetch(`/iqub/groups/${group.group_id}/contribute`, {
        method: "POST",
        body: JSON.stringify({
          cycle_id: group.cycle!.id,
          idempotency_key: generateCaptureKey(),
        }),
      });
      queryClient.invalidateQueries({ queryKey: ["iqub-group", group.group_id] });
      queryClient.invalidateQueries({ queryKey: ["iqub-groups"] });
      queryClient.invalidateQueries({ queryKey: ["iqub-members", group.group_id] });
      queryClient.invalidateQueries({ queryKey: ["balance"] });
      queryClient.invalidateQueries({ queryKey: ["entries"] });
      setPayStatus("success");
      setBurst((b) => b + 1);
      toast.show({
        title: t("groups.contribRecorded"),
        description: t("groups.contribRecordedText", { cycle: group.cycle!.number }),
        tone: "success",
      });
    } catch (e: any) {
      setPayStatus("error");
      toast.show({
        title: t("groups.contribFailed"),
        description: e?.message || t("groups.contribFailedText"),
        tone: "danger",
      });
    } finally {
      setContributing(false);
    }
  }

  async function onPinDigit(d: string) {
    if (contributing || pin.length >= 6) return;
    setPinError(false);
    const next = pin + d;
    setPin(next);
    if (next.length === 6) {
      const ok = await verifyPin(next);
      if (ok) {
        setPin("");
        await executeContribution();
      } else {
        setPinError(true);
        setPin("");
        toast.show({ title: t("groups.enterPin"), description: t("groups.wrongPin"), tone: "danger" });
      }
    }
  }

  async function handleInviteLink() {
    try {
      const response = await apiFetch<{ data: { join_code: string } }>(
        `/iqub/groups/${group.group_id}`
      );
      const code = response.data?.join_code;
      if (!code) {
        toast.show({ title: t("groups.shareFailed"), description: t("groups.shareFailedText"), tone: "danger" });
        return;
      }
      await Share.share({
        message: t("groups.shareIqub", { id: group.group_id, code }),
      });
    } catch (e: any) {
      toast.show({
        title: t("groups.shareFailed"),
        description: e?.message || t("groups.shareFailedText"),
        tone: "danger",
      });
    }
  }

  function handleAddInvitePress() {
    if (!isLeader && !isAgent) {
      toast.show({ title: t("groups.permissionDenied"), description: t("groups.permissionText"), tone: "warning" });
      return;
    }
    if (group.status === "ACTIVE") {
      toast.show({ title: t("groups.groupActiveTitle"), description: t("groups.groupActiveText"), tone: "warning" });
      return;
    }
    setInviteChoiceVisible(true);
  }

  const inviteMutation = useMutation({
    mutationFn: async (phone: string) => {
      await apiFetch(`/iqub/groups/${group.group_id}/invitations`, {
        method: "POST",
        body: JSON.stringify({ phone_number: phone }),
      });
    },
    onSuccess: () => {
      toast.show({ title: t("groups.inviteSent"), description: t("groups.inviteSentText"), tone: "success" });
      setInviteVisible(false);
      setInvitePhone("");
    },
    onError: (error: any) => {
      toast.show({
        title: t("groups.inviteFailed"),
        description: error?.message || t("groups.inviteFailedText"),
        tone: "danger",
      });
    },
  });

  function handleInvitePhone() {
    const fullMsisdn = toMsisdn(invitePhone);
    if (!fullMsisdn || fullMsisdn.length < 13 || !isValidEthiopianMobile(invitePhone)) {
      toast.show({ title: t("groups.phoneRequired"), description: t("groups.phoneRequiredText"), tone: "warning" });
      return;
    }
    inviteMutation.mutate(fullMsisdn);
  }

  const removeMutation = useMutation({
    mutationFn: async (userIdToRemove: string) => {
      await apiFetch(`/iqub/groups/${group.group_id}/members/remove`, {
        method: "DELETE",
        body: JSON.stringify({ user_id: userIdToRemove }),
      });
    },
    onSuccess: () => {
      toast.show({ title: t("groups.memberRemoved"), description: t("groups.memberRemovedText"), tone: "success" });
      setRemoveTarget(null);
      refetchMembers();
    },
    onError: (error: any) => {
      if (error?.message?.includes("HAS_DEBT")) {
        toast.show({ title: t("groups.cannotRemove"), description: t("groups.cannotRemoveText"), tone: "danger" });
      } else {
        toast.show({
          title: t("groups.removeFailed"),
          description: error?.message || t("groups.removeFailedText"),
          tone: "danger",
        });
      }
    },
  });

  const freqLabel =
    String(group.frequency).toUpperCase() === "WEEKLY" ? t("groups.weekly")
    : String(group.frequency).toUpperCase() === "BIWEEKLY" ? t("groups.biweekly")
    : String(group.frequency).toUpperCase() === "MINUTE" ? t("groups.minute")
    : t("groups.monthly");

  const paySheet = (
    <ConfettiBurst trigger={burst || undefined}>
      <ScrollView contentContainerStyle={styles.sheetContent} keyboardShouldPersistTaps="handled">
        {payStep === "amount" ? (
          <>
            <Text style={[styles.sheetTitle, { color: colors.text }]}>{t("groups.confirmTitle")}</Text>
            <MoneyField
              value={payAmountMinor}
              onChangeValue={() => {}}
              editable={false}
              label={t("groups.yourContribution")}
              currency="ETB "
              textStyle={styles.moneyText}
            />
            <Text style={[styles.note, { color: colors.textMuted }]}>{t("groups.amountFixed")}</Text>
            <Card>
              {[
                [t("groups.group"), group.name],
                [t("groups.cycle"), hasCycle ? String(cycle!.number) : "—"],
                [t("groups.fee"), `ETB ${formatETB(Math.round(payAmountMinor * 0.01))}`],
                [t("groups.total"), `ETB ${formatETB(payAmountMinor)}`],
              ].map(([label, value]) => (
                <View key={label} style={styles.summaryRow}>
                  <Text style={[styles.summaryLabel, { color: colors.textMuted }]}>{label}</Text>
                  <Text style={[styles.summaryValue, { color: colors.text }]}>{value}</Text>
                </View>
              ))}
              <Text style={[styles.note, { color: colors.textMuted }]}>{t("groups.feeNote")}</Text>
            </Card>
            <View style={styles.ctaWrap}>
              <StatusButton status="idle" onPress={() => setPayStep("pin")}>
                {t("common.confirm")}
              </StatusButton>
            </View>
          </>
        ) : (
          <>
            <Text style={[styles.sheetTitle, { color: colors.text }]}>{t("groups.enterPin")}</Text>
            <Text style={[styles.note, styles.center, { color: colors.textMuted }]}>
              {t("groups.pinSub", { amount: `ETB ${formatETB(payAmountMinor)}` })}
            </Text>
            <PinDots length={6} filled={pin.length} error={pinError} />
            {pinError && (
              <Text style={[styles.note, styles.center, { color: colors.danger }]}>{t("groups.wrongPin")}</Text>
            )}
            <PinPad
              onDigit={onPinDigit}
              onDelete={() => setPin((p) => p.slice(0, -1))}
              deleteLabel={t("groups.delete")}
              disabled={contributing || payStatus === "success"}
            />
            <View style={styles.ctaWrap}>
              <StatusButton
                status={payStatus}
                disabled={contributing}
                successLabel={t("common.done")}
                errorLabel={t("groups.retry")}
                onPress={() => {
                  if (payStatus === "success") setPayOpen(false);
                  else setPayStep("amount");
                }}
              >
                {payStatus === "success" ? t("common.done") : t("groups.contributeNow")}
              </StatusButton>
            </View>
          </>
        )}
      </ScrollView>
    </ConfettiBurst>
  );

  return (
    <MorphSheet
      open={payOpen}
      onOpenChange={setPayOpen}
      sheet={paySheet}
      snapPoints={[0.62, 0.94]}
      accessibilityLabel={t("groups.contributeNow")}
    >
      <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top + 12 }}>
        <View style={{ paddingHorizontal: 20 }}>
          <PageHeader
            title={group.name}
            subtitle={`${group.member_limit} ${t("groups.members")} · ${freqLabel}${isLeader ? ` · ${t("groups.leader")}` : ""}`}
            onBack={onBack}
            backLabel={t("groups.back")}
            right={<StatusPill label={freqLabel} tone="neutral" />}
          />
        </View>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.content,
            {
              // 140 clearance above floating tabs + room for the floating CTA.
              paddingBottom: isMember ? 288 : 140,
            },
          ]}
        >
          <View style={[styles.heroArt, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={[styles.heroGlow, { backgroundColor: colors.azureSoft }]} />
            <View style={[styles.heroRing, { borderColor: colors.warning, backgroundColor: colors.background }]}>
              <HugeiconsIcon icon={UserGroupIcon} size={26} color={colors.azure} strokeWidth={1.5} />
            </View>
          </View>
          {group.status === "CANCELLED" && (
            <NoticeBar messages={[{ text: `${t("groups.groupDisbanded")} — ${t("groups.disbandedText")}` }]} />
          )}
          {myDebtMinor > 0 && (
            <NoticeBar
              messages={[
                {
                  text: `${t("groups.outstandingDebt")}: ${t("groups.debtText", { amount: `ETB ${formatETB(myDebtMinor)}` })}`,
                },
              ]}
            />
          )}

          {/* Agenda: next collection first, like a calendar entry. */}
          <NextCollectionCard
            label={t("groups.nextCollection")}
            date={dueValid ? dueDate : null}
            dateFallback={t("groups.waitingStart")}
            title={
              dueValid
                ? dueDate!.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" })
                : t("groups.waitingStart")
            }
            meta={`${hasCycle ? t("groups.cycleN", { n: cycle!.number }) : freqLabel} · ${t("groups.paidOf", { paid: paidMembers, total: group.member_limit })}`}
            amountLabel={
              isMember && hasCycle && !hasPaidCurrentCycle
                ? t("groups.dueToPay")
                : t("groups.yourContribution")
            }
            amountText={`ETB ${formatETB(payAmountMinor)}`}
            tip={
              isMember && hasCycle && !hasPaidCurrentCycle
                ? t("groups.dueTipIqub", { amount: `ETB ${formatETB(payAmountMinor)}` })
                : undefined
            }
            tipLabel={t("groups.dueToPay")}
            countdown={{
              labels: {
                days: t("countdown.days"),
                hours: t("countdown.hours"),
                minutes: t("countdown.minutes"),
                seconds: t("countdown.seconds"),
              },
              liveLabel: t("countdown.dueNow"),
            }}
          >
            {dueValid ? (
              <View style={styles.calendarWrap}>
                <MonthCalendar
                  value={selectedDate ?? dueDate}
                  onChange={setSelectedDate}
                  initialMonth={dueDate!}
                  marked={[dueDate!]}
                />
              </View>
            ) : null}
          </NextCollectionCard>

          {/* Pool: StepsBar data card — collected towards the pool goal. */}
          <PoolStepsCard
            headerLabel={t("groups.totalPool")}
            headerAmount={`ETB ${formatETB(collectedMinor + remainingMinor, 0)}`}
            pillLabel={`${t("groups.paidOf", { paid: paidMembers, total: group.member_limit })} · ${Math.round(progressPercent)}%`}
            pillTone={progressPercent === 100 ? "success" : "warning"}
            stepsLabel={t("groups.collected")}
            stepsMajor={collectedMinor / 100}
            goalMajor={(collectedMinor + remainingMinor) / 100}
            sideTop={`${kETB(remainingMinor / 100)} ${t("groups.remaining")}`}
            sideBottom={`${kETB((collectedMinor + remainingMinor) / 100)} ${t("groups.totalPool")}`}
            legend={[
              { label: t("groups.collected"), valueMinor: collectedMinor, color: colors.azure },
              { label: t("groups.remaining"), valueMinor: remainingMinor, color: colors.warning },
            ]}
          >
            <Text style={[styles.note, styles.cardFoot, { color: colors.textMuted }]}>
              {t("groups.feeNote")}
            </Text>
            {hasCycle && progressPercent < 100 && dueValid && dueDate!.getTime() < Date.now() + 86400000 && (
              <Text style={[styles.deficit, { color: colors.danger }]}>{t("groups.deficit")}</Text>
            )}
          </PoolStepsCard>

          {/* Members + invite: real faces, one avatar-add, quiet invite. */}
          <MembersCard
            title={t("groups.members")}
            countLabel={`${members.length || people.length} / ${group.member_limit}`}
            people={people}
            emptyText={t("groups.noMembersText")}
            onAdd={handleAddInvitePress}
            addLabel={t("groups.addInvite")}
          >
            {group.join_code ? (
              <View style={styles.copyWrap}>
                <Text style={[styles.label, { color: colors.textMuted }]}>{t("groups.inviteCode")}</Text>
                <CopyChip
                  value={group.join_code}
                  label={t("groups.copy")}
                  onCopy={async (v) => {
                    await Clipboard.setStringAsync(v);
                    toast.show({ title: t("groups.copied"), tone: "success" });
                  }}
                />
              </View>
            ) : null}
          </MembersCard>

          <Text style={[styles.sectionHead, { color: colors.text }]}>{t("groups.cycleTimeline")}</Text>
          <Card>
            <Timeline
              events={[
                {
                  key: "cycle",
                  title: hasCycle ? t("groups.cycleN", { n: cycle!.number }) : t("groups.waitingStart"),
                  time: t("groups.paidOf", { paid: paidMembers, total: group.member_limit }),
                  description: `${t("groups.collected")}: ETB ${formatETB(collectedMinor, 0)} · ${t("groups.remaining")}: ETB ${formatETB(remainingMinor, 0)}`,
                  state: hasCycle ? "current" : "upcoming",
                },
                {
                  key: "payout",
                  title: t("groups.nextPayout"),
                  time: dueValid
                    ? t("groups.dueOn", {
                        date: dueDate!.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
                      })
                    : t("groups.waitingStart"),
                  description: `${t("groups.totalPayout")}: ETB ${formatETB(group.cycle_minor * group.member_limit, 0)}`,
                  state: progressPercent === 100 ? "done" : "upcoming",
                },
              ]}
            />
          </Card>

          <Text style={[styles.sectionHead, { color: colors.text }]}>{t("groups.payoutOrderTitle")}</Text>
          <Text style={[styles.note, { color: colors.textMuted }]}>{t("groups.payoutOrderWho")}</Text>
          {membersLoading ? (
            <SkeletonGroup accessibilityLabel={t("common.loading")}>
              <View style={styles.skeletons}>
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} height={64} radius={18} />
                ))}
              </View>
            </SkeletonGroup>
          ) : sortedMembers.length === 0 ? (
            <EmptyState title={t("groups.noMembers")} description={t("groups.noMembersText")} />
          ) : (
            sortedMembers.map((member, index) => {
              const isMe = member.user_id === currentUserId || member.user_id === user?.userId;
              const paid = isPaidState(member.cycle_state);
              const myIndex = sortedMembers.findIndex(
                (m) => m.user_id === currentUserId || m.user_id === user?.userId
              );
              const isAfterMe = !isMe && myIndex !== -1 && index === myIndex + 1;
              const label = isMe
                ? t("groups.you")
                : member.name || t("groups.memberN", { n: member.payout_order || index + 1 });
              const row = (
                <View
                  style={[
                    styles.memberRow,
                    {
                      backgroundColor: colors.surface,
                      borderColor: isMe ? colors.azure : colors.border,
                    },
                  ]}
                >
                  <View style={[styles.position, { backgroundColor: paid ? colors.azureSoft : colors.surfaceSunken }]}>
                    <Text style={[styles.positionText, { color: paid ? colors.azure : colors.textMuted }]}>
                      {member.payout_order || index + 1}
                    </Text>
                  </View>
                  <Avatar name={label} size={40} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.memberName, { color: colors.text }]} numberOfLines={1}>{label}</Text>
                    <Text style={[styles.note, { color: colors.textMuted }]}>
                      {isMe ? t("groups.yourPosition") : isAfterMe ? t("groups.afterYou") : t("groups.upcoming")}
                    </Text>
                  </View>
                  <View style={styles.memberRight}>
                    <Text style={[styles.memberAmount, { color: colors.text }]}>
                      ETB {formatETB(group.cycle_minor, 0)}
                    </Text>
                    {paid && <StatusPill label={t("groups.paidCycle")} tone="success" />}
                  </View>
                </View>
              );
              return isLeader && !isMe && group.status !== "ACTIVE" ? (
                <SwipeRow
                  key={member.membership_id}
                  accessibilityLabel={label}
                  trailing={[
                    {
                      key: "remove",
                      label: t("groups.remove"),
                      tone: "danger",
                      icon: (c) => <HugeiconsIcon icon={Delete01Icon} size={18} color={c} />,
                      onPress: () => setRemoveTarget({ id: member.user_id, label }),
                    },
                  ]}
                >
                  {row}
                </SwipeRow>
              ) : (
                <View key={member.membership_id}>{row}</View>
              );
            })
          )}
          <Pressable
            onPress={() => {
              refetchGroup();
              refetchMembers();
            }}
            accessibilityRole="button"
            style={styles.refreshWrap}
          >
            <Text style={[styles.refreshText, { color: colors.azure }]}>{t("groups.retry")}</Text>
          </Pressable>
        </ScrollView>

        {isMember && (
          <View
            style={[
              styles.bottomBar,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                // Floating Liquid Tabs: 64 high + bottom inset; sit above them.
                bottom: 64 + Math.max(insets.bottom, 12) + 12,
              },
            ]}
          >
            {group.status === "COMPLETE" || group.status === "COMPLETED" ? (
              isLeader ? (
                <>
                  <Text style={[styles.note, styles.center, { color: colors.textMuted }]}>
                    {t("groups.restartText")}
                  </Text>
                  <TwoStepButton
                    confirmLabel={t("groups.restart")}
                    cancelLabel={t("common.cancel")}
                    tone="ember"
                    disabled={restartMutation.isPending}
                    onConfirm={() => restartMutation.mutate()}
                  >
                    {t("groups.restartIqub")}
                  </TwoStepButton>
                </>
              ) : (
                <View style={styles.ctaWrap}>
                  <StatusButton status="idle" disabled>
                    {t("groups.groupCompleted")}
                  </StatusButton>
                  <Text style={[styles.note, { color: colors.textMuted }]}>{t("groups.allCyclesDone")}</Text>
                </View>
              )
            ) : (
              <>
                {!hasCycle && isLeader && (
                  <>
                    <Text style={[styles.note, styles.center, { color: colors.textMuted }]}>
                      {t("groups.cancelGroupText")}
                    </Text>
                    <TwoStepButton
                      confirmLabel={t("groups.yesCancel")}
                      cancelLabel={t("common.cancel")}
                      tone="danger"
                      disabled={cancelMutation.isPending || startMutation.isPending || contributing}
                      onConfirm={() => cancelMutation.mutate()}
                    >
                      {t("groups.cancelGroup")}
                    </TwoStepButton>
                  </>
                )}
                <View style={styles.ctaWrap}>
                  <StatusButton
                    status={contributing || startMutation.isPending ? "loading" : hasPaidCurrentCycle ? "success" : "idle"}
                    disabled={
                      contributing ||
                      startMutation.isPending ||
                      (!hasCycle && !isLeader) ||
                      hasPaidCurrentCycle
                    }
                    successLabel={t("groups.paidCycle")}
                    onPress={!hasCycle && isLeader ? () => startMutation.mutate() : handleContribute}
                  >
                    {!hasCycle && isLeader
                      ? t("groups.startCycle", { n: group.rotation_number })
                      : hasPaidCurrentCycle
                        ? t("groups.paidCycle")
                        : t("groups.contributeNow")}
                  </StatusButton>
                  <Text style={[styles.note, { color: colors.textMuted }]}>
                    {!hasCycle && isLeader
                      ? t("groups.beginFirst")
                      : hasPaidCurrentCycle
                        ? t("groups.allSet")
                        : `ETB ${formatETB(payAmountMinor)}${myDebtMinor > 0 ? ` (${t("groups.includesDebt")})` : ""} · ${t("groups.securePin")}`}
                  </Text>
                </View>
              </>
            )}
          </View>
        )}

        <PopDialog
          visible={inviteChoiceVisible}
          onClose={() => setInviteChoiceVisible(false)}
          title={t("groups.addInvite")}
          message={t("groups.addMemberSub")}
          actions={[
            {
              label: t("groups.inviteByPhone"),
              tone: "primary",
              onPress: () => {
                setInviteChoiceVisible(false);
                setInviteVisible(true);
              },
            },
            {
              label: t("groups.shareLink"),
              onPress: () => {
                setInviteChoiceVisible(false);
                handleInviteLink();
              },
            },
            { label: t("common.cancel"), onPress: () => setInviteChoiceVisible(false) },
          ]}
        >
          <View style={styles.dialogIcon}>
            <HugeiconsIcon icon={Share01Icon} size={22} color={colors.azure} strokeWidth={1.7} />
          </View>
        </PopDialog>

        <PopDialog
          visible={inviteVisible}
          onClose={() => !inviteMutation.isPending && setInviteVisible(false)}
          title={t("groups.addMember")}
          message={t("groups.addMemberSub")}
          actions={[
            { label: t("common.cancel"), onPress: () => setInviteVisible(false) },
            {
              label: t("groups.sendInvitation"),
              tone: "primary",
              onPress: handleInvitePhone,
            },
          ]}
        >
          <View style={styles.dialogBody}>
            <PhoneField
              label={t("groups.phoneNumber")}
              value={invitePhone}
              onChangeText={setInvitePhone}
              autoFocus
            />
            <Text style={[styles.note, { color: colors.textMuted }]}>{t("groups.inviteHint")}</Text>
            <View style={styles.dialogIcon}>
              <HugeiconsIcon icon={SentIcon} size={15} color={colors.textSubtle} />
            </View>
          </View>
        </PopDialog>

        <PopDialog
          visible={removeTarget !== null}
          onClose={() => setRemoveTarget(null)}
          title={t("groups.removeMember")}
          message={removeTarget ? t("groups.removeConfirm", { name: removeTarget.label }) : undefined}
          actions={[
            { label: t("common.cancel"), onPress: () => setRemoveTarget(null) },
            {
              label: t("groups.remove"),
              tone: "danger",
              onPress: () => removeTarget && removeMutation.mutate(removeTarget.id),
            },
          ]}
        />

        <WinModal
          visible={showWinModal}
          onClose={handleCloseWinModal}
          amountMinor={group.cycle_minor * group.member_limit}
          cycleNumber={group.rotation_number}
          rotationNumber={roundNumber}
        />
      </View>
    </MorphSheet>
  );
}

const styles = StyleSheet.create({
  // Hero art banner under the PageHeader; ring pinned top-right.
  heroArt: {
    height: 96, borderRadius: 24, borderWidth: 1, overflow: "hidden",
    alignItems: "flex-end", justifyContent: "flex-start", paddingRight: 20, paddingTop: 14,
  },
  heroGlow: { position: "absolute", top: -46, right: -30, width: 150, height: 150, borderRadius: 75 },
  heroRing: {
    width: 54, height: 54, borderRadius: 27, borderWidth: 2,
    alignItems: "center", justifyContent: "center",
  },
  content: { paddingHorizontal: 20, gap: 12 },
  sectionHead: { fontSize: 17, fontWeight: "800", letterSpacing: -0.3, marginTop: 10 },
  calendarWrap: { marginTop: 14 },
  cardFoot: { marginTop: 10 },
  label: { fontSize: 12, fontWeight: "700" },
  note: { fontSize: 12.5, lineHeight: 17 },
  center: { textAlign: "center" },
  deficit: { fontSize: 12.5, fontWeight: "700", marginTop: 10, lineHeight: 17 },
  copyWrap: { gap: 8, marginTop: 12 },
  skeletons: { gap: 10 },
  memberRow: {
    flexDirection: "row", alignItems: "center", gap: 12,
    borderWidth: 1, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 12,
  },
  position: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  positionText: { fontSize: 13, fontWeight: "800" },
  memberName: { fontSize: 15, fontWeight: "800" },
  memberRight: { alignItems: "flex-end", gap: 5 },
  memberAmount: { fontSize: 14, fontWeight: "800" },
  refreshWrap: { alignItems: "center", paddingVertical: 8 },
  refreshText: { fontSize: 13.5, fontWeight: "800" },
  bottomBar: {
    position: "absolute", left: 16, right: 16,
    borderWidth: 1, borderRadius: 24, padding: 14, gap: 10,
    shadowColor: "#000000", shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.14, shadowRadius: 24, elevation: 10,
  },
  ctaWrap: { alignItems: "center", gap: 7 },
  sheetContent: { paddingHorizontal: 20, paddingBottom: 36, gap: 14 },
  sheetTitle: { fontSize: 21, fontWeight: "800", letterSpacing: -0.3 },
  moneyText: { fontSize: 32 },
  summaryRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 8, gap: 16 },
  summaryLabel: { fontSize: 13.5 },
  summaryValue: { fontSize: 14, fontWeight: "800" },
  dialogBody: { gap: 10 },
  dialogIcon: { alignItems: "center", paddingVertical: 6 },
});
