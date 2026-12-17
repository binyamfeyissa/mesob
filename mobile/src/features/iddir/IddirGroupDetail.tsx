/**
 * Iddir group detail — reimagination.
 * Single back row, ParallaxHeader over a dark hero (no blue band), Donut of
 * premium vs benefit, Pay Premium / File Claim actions in the layout,
 * SegmentBar overview/claims/members, Timeline claims, MonthCalendar claim
 * dates, AvatarStack members, group-code CopyChip, MorphSheet premium
 * (MoneyField summary -> PIN -> StatusButton -> Confetti) and MorphSheet
 * claim. No balance card, no progress bar, no duplicate titles.
 * Queries/mutations/payloads preserved. Premium amount is fixed by the
 * group (payload: {period, idempotency_key}); the API sends no premium
 * due date, so no countdown is invented.
 */
import { useState } from "react";
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Clipboard from "expo-clipboard";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HugeiconsIcon } from "@hugeicons/react-native";
import {
  Add01Icon, ArrowLeft01Icon, Calendar03Icon, Delete01Icon,
  File01Icon, Share01Icon, Shield01Icon, UserGroupIcon, Wallet02Icon,
} from "@hugeicons/core-free-icons";
import { apiFetch } from "../../api/client";
import { useAuthStore } from "../../lib/authStore";
import { generateCaptureKey } from "../../sync/idempotency";
import { verifyPin } from "../../utils/pin";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { AvatarStack } from "../../components/kinetik/avatar-stack";
import { ConfettiBurst } from "../../components/kinetik/confetti-burst";
import { CopyChip } from "../../components/kinetik/copy-chip";
import { DonutChart } from "../../components/kinetik/donut-chart";
import { EmptyState } from "../../components/kinetik/empty-state";
import { MoneyField } from "../../components/kinetik/money-field";
import { MonthCalendar } from "../../components/kinetik/month-calendar";
import { MorphSheet } from "../../components/kinetik/morph-sheet";
import { NoticeBar } from "../../components/kinetik/notice-bar";
import { ParallaxHeader } from "../../components/kinetik/parallax-header";
import { PopDialog } from "../../components/kinetik/pop-dialog";
import { SegmentBar } from "../../components/kinetik/segment-bar";
import { Skeleton, SkeletonGroup } from "../../components/kinetik/skeleton-sweep";
import { StatusButton, type ButtonStatus } from "../../components/kinetik/status-button";
import { SwipeRow } from "../../components/kinetik/swipe-row";
import { Timeline } from "../../components/kinetik/timeline";
import {
  Avatar, Card, MesobRow, PhoneField, PinDots, PinPad, SectionTitle,
  StatusPill, formatETB, isValidEthiopianMobile, toMsisdn, useToast,
} from "../../components/mesob";
import { useT } from "../../i18n";
import { FileClaimForm } from "./FileClaimForm";

export interface IddirGroupData {
  group_id: string;
  name: string;
  description: string;
  total_members: number;
  premium_minor: number;
  benefit_minor: number;
  frequency: string;
  coverage_status: string;
  leader_id?: string;
}

interface ClaimRow {
  id: string;
  type: string;
  status: string;
  settled_minor: number;
  created_at: string;
}

interface Props {
  group: IddirGroupData;
  onBack: () => void;
}

interface MemberRow {
  user_id: string;
  msisdn?: string;
  name?: string;
  role?: string;
  coverage_status?: string;
  joined_at?: string;
}

type DetailTab = "overview" | "claims" | "members";

/** Short centre figure for the donut (full amount sits outside the ring). */
function compactETB(minor: number): string {
  const major = Math.abs(Number(minor || 0)) / 100;
  const trim = (v: number) => (v >= 100 ? String(Math.round(v)) : String(Math.round(v * 10) / 10));
  if (major >= 1_000_000) return `ETB ${trim(major / 1_000_000)}M`;
  if (major >= 10_000) return `ETB ${trim(major / 1_000)}K`;
  return `ETB ${formatETB(minor, 0)}`;
}

function currentPeriod(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export function IddirGroupDetail({ group, onBack }: Props) {
  const t = useT();
  const toast = useToast();
  const { colors } = useKinetikTheme();
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<DetailTab>("overview");
  const [filingClaim, setFilingClaim] = useState(false);
  const [payingPremium, setPayingPremium] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [payStep, setPayStep] = useState<"amount" | "pin">("amount");
  const [pin, setPin] = useState("");
  const [pinError, setPinError] = useState(false);
  const [payStatus, setPayStatus] = useState<ButtonStatus>("idle");
  const [burst, setBurst] = useState(0);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [removeTarget, setRemoveTarget] = useState<{ id: string; label: string } | null>(null);

  const queryClient = useQueryClient();

  const {
    data: claimsData,
    isLoading: claimsLoading,
    refetch: refetchClaims,
  } = useQuery({
    queryKey: ["iddir-claims", group.group_id],
    queryFn: () => apiFetch<{ data: ClaimRow[] }>(`/iddir/groups/${group.group_id}/claims`),
  });
  const claims = claimsData?.data ?? [];

  const { user } = useAuthStore();
  const isAgent = user?.role === "AGENT";
  const isMember = Boolean(group.coverage_status && group.coverage_status !== "NONE");
  const isLeader = group.leader_id === user?.userId;

  const [inviteVisible, setInviteVisible] = useState(false);
  const [invitePhone, setInvitePhone] = useState("");

  const { data: membersData, isLoading: membersLoading } = useQuery({
    queryKey: ["iddir-members", group.group_id],
    queryFn: () => apiFetch<{ data: MemberRow[] }>(`/iddir/groups/${group.group_id}/members`),
  });
  const rawMembers =
    (membersData as any)?.data?.members || (membersData as any)?.data ||
    (membersData as any)?.members || membersData;
  const members: MemberRow[] = Array.isArray(rawMembers) ? rawMembers : [];

  const addMemberMutation = useMutation({
    mutationFn: (userMsisdn: string) =>
      apiFetch(`/iddir/groups/${group.group_id}/members/agent-add`, {
        method: "POST",
        body: JSON.stringify({ msisdn: userMsisdn }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["iddir-members", group.group_id] });
      queryClient.invalidateQueries({ queryKey: ["iddir-groups"] });
      setInviteVisible(false);
      setInvitePhone("");
      toast.show({ title: t("groups.success"), description: t("groups.memberAdded"), tone: "success" });
    },
    onError: (error: any) => {
      toast.show({
        title: t("groups.failed"),
        description: error?.message || t("groups.addFailed"),
        tone: "danger",
      });
    },
  });

  const removeMemberMutation = useMutation({
    mutationFn: (targetUserId: string) =>
      apiFetch(`/iddir/groups/${group.group_id}/members/agent-remove`, {
        method: "POST",
        body: JSON.stringify({ user_id: targetUserId }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["iddir-members", group.group_id] });
      queryClient.invalidateQueries({ queryKey: ["iddir-groups"] });
      setRemoveTarget(null);
      toast.show({ title: t("groups.removed"), description: t("groups.removedText"), tone: "success" });
    },
    onError: (error: any) => {
      toast.show({
        title: t("groups.failed"),
        description: error?.message || t("groups.removeIddirFailed"),
        tone: "danger",
      });
    },
  });

  async function handleInviteLink() {
    const code = group.group_id;
    try {
      await Share.share({
        message: t("groups.shareIddir", { name: group.name, code }),
      });
    } catch {
      toast.show({ title: t("groups.groupCode"), description: `${t("groups.groupCode")}: ${code}` });
    }
  }

  function handleAddMemberSubmit() {
    const fullMsisdn = toMsisdn(invitePhone);
    if (!fullMsisdn || fullMsisdn.length < 13 || !isValidEthiopianMobile(invitePhone)) {
      toast.show({ title: t("groups.phoneRequired"), description: t("groups.phoneRequiredText"), tone: "warning" });
      return;
    }
    addMemberMutation.mutate(fullMsisdn);
  }

  const coverageLabel =
    group.coverage_status === "ACTIVE" ? t("groups.coverageActive")
    : group.coverage_status === "PAYMENT_DUE" ? t("groups.paymentDue")
    : group.coverage_status === "LAPSED" ? t("groups.coverageLapsed")
    : group.coverage_status === "FACILITATOR" ? t("groups.facilitator")
    : group.coverage_status || t("groups.unknown");
  const coverageTone =
    group.coverage_status === "ACTIVE" || group.coverage_status === "FACILITATOR" ? "success"
    : group.coverage_status === "PAYMENT_DUE" ? "warning"
    : group.coverage_status === "LAPSED" ? "danger"
    : "neutral";
  const coverageText =
    group.coverage_status === "ACTIVE" ? t("groups.coverageTextActive")
    : group.coverage_status === "PAYMENT_DUE" ? t("groups.coverageTextDue")
    : group.coverage_status === "LAPSED" ? t("groups.coverageTextLapsed")
    : t("groups.coverageTextOther");

  const freqLabel =
    String(group.frequency ?? "").toUpperCase() === "WEEKLY" ? t("groups.weekly")
    : String(group.frequency ?? "").toUpperCase() === "QUARTERLY" ? t("groups.quarterly")
    : group.frequency ? t("groups.monthly") : "—";
  const premiumText =
    group.premium_minor != null ? `ETB ${formatETB(group.premium_minor, 0)}` : "—";
  const benefitText =
    group.benefit_minor != null ? `ETB ${formatETB(group.benefit_minor, 0)}` : "—";

  function openPayPremium() {
    setPayStep("amount");
    setPayStatus("idle");
    setPin("");
    setPinError(false);
    setPayOpen(true);
  }

  async function executePayPremium() {
    const period = currentPeriod();
    setPayingPremium(true);
    setPayStatus("loading");
    try {
      await apiFetch(`/iddir/groups/${group.group_id}/premium`, {
        method: "POST",
        body: JSON.stringify({
          period,
          idempotency_key: generateCaptureKey(),
        }),
      });
      queryClient.invalidateQueries({ queryKey: ["iddir-groups"] });
      setPayStatus("success");
      setBurst((b) => b + 1);
      toast.show({
        title: t("groups.premiumPaid"),
        description: t("groups.premiumRenewed", { period }),
        tone: "success",
      });
    } catch (e: any) {
      setPayStatus("error");
      toast.show({
        title: t("groups.paymentFailed"),
        description: e?.message || t("groups.paymentFailedText"),
        tone: "danger",
      });
    } finally {
      setPayingPremium(false);
    }
  }

  async function onPinDigit(d: string) {
    if (payingPremium || pin.length >= 6) return;
    setPinError(false);
    const next = pin + d;
    setPin(next);
    if (next.length === 6) {
      const ok = await verifyPin(next);
      if (ok) {
        setPin("");
        await executePayPremium();
      } else {
        setPinError(true);
        setPin("");
        toast.show({ title: t("groups.enterPin"), description: t("groups.wrongPin"), tone: "danger" });
      }
    }
  }

  const claimLabel = (status: string) =>
    status === "UNDER_REVIEW" ? t("groups.underReview")
    : status === "APPROVED" ? t("groups.approved")
    : status === "REJECTED" ? t("groups.rejected")
    : status === "SETTLED" ? t("groups.settled")
    : status;
  const claimTone = (status: string) =>
    status === "APPROVED" || status === "SETTLED" ? "success"
    : status === "REJECTED" ? "danger"
    : status === "UNDER_REVIEW" ? "warning"
    : "neutral";
  const claimTypeLabel = (type: string) =>
    type === "MEDICAL" ? t("groups.medical")
    : type === "FUNERAL" ? t("groups.funeral")
    : type === "ACCIDENT" ? t("groups.accident")
    : type === "OTHER" ? t("groups.other")
    : type.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (l) => l.toUpperCase());

  const claimDates = claims
    .map((c) => new Date(c.created_at))
    .filter((d) => !Number.isNaN(d.getTime()));
  const people = members
    .filter((m) => m.name)
    .map((m, i) => ({ id: String(m.user_id ?? i), name: String(m.name) }));

  const paySheet = (
    <ConfettiBurst trigger={burst || undefined}>
      <ScrollView contentContainerStyle={styles.sheetContent} keyboardShouldPersistTaps="handled">
        {payStep === "amount" ? (
          <>
            <Text style={[styles.sheetTitle, { color: colors.text }]}>{t("groups.payPremium")}</Text>
            <Text style={[styles.note, { color: colors.textMuted }]}>
              {t("groups.payPremiumConfirm", { amount: premiumText, period: currentPeriod() })}
            </Text>
            <MoneyField
              value={group.premium_minor ?? 0}
              onChangeValue={() => {}}
              editable={false}
              label={t("groups.premium")}
              currency="ETB "
              textStyle={styles.moneyText}
            />
            <Text style={[styles.note, { color: colors.textMuted }]}>{t("groups.amountFixed")}</Text>
            <Card>
              {[
                [t("groups.group"), group.name],
                [t("groups.period"), currentPeriod()],
                [t("groups.total"), premiumText],
              ].map(([label, value]) => (
                <View key={label} style={styles.summaryRow}>
                  <Text style={[styles.summaryLabel, { color: colors.textMuted }]}>{label}</Text>
                  <Text style={[styles.summaryValue, { color: colors.text }]}>{value}</Text>
                </View>
              ))}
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
              {t("groups.pinSub", { amount: premiumText })}
            </Text>
            <PinDots length={6} filled={pin.length} error={pinError} />
            {pinError && (
              <Text style={[styles.note, styles.center, { color: colors.danger }]}>{t("groups.wrongPin")}</Text>
            )}
            <PinPad
              onDigit={onPinDigit}
              onDelete={() => setPin((p) => p.slice(0, -1))}
              deleteLabel={t("groups.delete")}
              disabled={payingPremium || payStatus === "success"}
            />
            <View style={styles.ctaWrap}>
              <StatusButton
                status={payStatus}
                disabled={payingPremium}
                successLabel={t("common.done")}
                errorLabel={t("groups.retry")}
                onPress={() => {
                  if (payStatus === "success") setPayOpen(false);
                  else setPayStep("amount");
                }}
              >
                {payStatus === "success" ? t("common.done") : t("groups.payPremium")}
              </StatusButton>
            </View>
          </>
        )}
      </ScrollView>
    </ConfettiBurst>
  );

  const claimSheet = (
    <ScrollView contentContainerStyle={styles.sheetContent} keyboardShouldPersistTaps="handled">
      <Text style={[styles.sheetTitle, { color: colors.text }]}>{t("groups.claimIntroTitle")}</Text>
      <Text style={[styles.note, { color: colors.textMuted }]}>{t("groups.claimIntroText")}</Text>
      <FileClaimForm
        groupId={group.group_id}
        onFiled={(claimId) => {
          setFilingClaim(false);
          refetchClaims();
          setActiveTab("claims");
          toast.show({
            title: t("groups.claimFiled"),
            description: t("groups.claimFiledText", { id: claimId.slice(-8) }),
            tone: "success",
          });
        }}
      />
    </ScrollView>
  );

  return (
    <MorphSheet
      open={payOpen}
      onOpenChange={setPayOpen}
      sheet={paySheet}
      snapPoints={[0.62, 0.94]}
      accessibilityLabel={t("groups.payPremium")}
    >
      <MorphSheet
        open={filingClaim}
        onOpenChange={setFilingClaim}
        sheet={claimSheet}
        snapPoints={[0.72, 0.94]}
        accessibilityLabel={t("groups.fileClaim")}
      >
        <View style={{ flex: 1, backgroundColor: colors.background }}>
          <View style={[styles.backRow, { paddingTop: insets.top + 10 }]}>
            <Pressable
              onPress={onBack}
              accessibilityRole="button"
              accessibilityLabel={t("groups.back")}
              style={[styles.backBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <HugeiconsIcon icon={ArrowLeft01Icon} size={20} color={colors.text} strokeWidth={1.8} />
            </Pressable>
            <StatusPill label={coverageLabel} tone={coverageTone as any} />
          </View>

          <ParallaxHeader
            title={group.name}
            subtitle={group.description || t("groups.communityProtection")}
            headerHeight={196}
            topInset={0}
            header={
              <View style={[styles.heroArt, { backgroundColor: colors.surface }]}>
                <View style={[styles.heroGlow, { backgroundColor: colors.azureSoft }]} />
                <View style={[styles.heroRing, { borderColor: colors.azure, backgroundColor: colors.background }]}>
                  <HugeiconsIcon icon={Shield01Icon} size={26} color={colors.warning} strokeWidth={1.5} />
                </View>
              </View>
            }
            contentContainerStyle={styles.content}
          >
            {/* Agenda: current premium period, no invented due date. */}
            <Card>
              <View style={styles.agendaRow}>
                <View style={[styles.dateTile, { backgroundColor: colors.azureSoft }]}>
                  <Text style={[styles.dateDay, { color: colors.azure }]}>
                    {new Date().toLocaleDateString("en-US", { month: "short" })}
                  </Text>
                  <Text style={[styles.dateMonth, { color: colors.azure }]}>{new Date().getFullYear()}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.heroLabel, { color: colors.warning }]}>
                    {t("groups.currentPeriod").toUpperCase()}
                  </Text>
                  <Text style={[styles.dueDate, { color: colors.text }]} numberOfLines={1}>
                    {currentPeriod()} · {freqLabel}
                  </Text>
                  <Text style={[styles.note, { color: colors.textMuted }]}>
                    {t("groups.premium")}: {premiumText} · {coverageLabel}
                  </Text>
                </View>
                <HugeiconsIcon icon={Calendar03Icon} size={22} color={colors.warning} strokeWidth={1.6} />
              </View>
              {claimDates.length > 0 && (
                <View style={styles.calendarWrap}>
                  <MonthCalendar
                    value={selectedDate ?? claimDates[0]!}
                    onChange={setSelectedDate}
                    initialMonth={claimDates[0]!}
                    marked={claimDates}
                  />
                </View>
              )}
            </Card>

            {/* Donut: small ring, full benefit outside, clean legend rows. */}
            <Card>
              <View style={styles.donutRow}>
                <DonutChart
                  accessibilityLabel={t("groups.benefitPayout")}
                  centerLabel={t("groups.total")}
                  size={128}
                  thickness={14}
                  legend={false}
                  formatValue={compactETB}
                  data={[
                    { label: t("groups.premium"), value: Number(group.premium_minor) || 0, color: colors.azure },
                    { label: t("groups.benefit"), value: Number(group.benefit_minor) || 0, color: colors.warning },
                  ]}
                />
                <View style={styles.donutSide}>
                  <Text style={[styles.heroLabel, { color: colors.textMuted }]}>
                    {t("groups.benefitPayout").toUpperCase()}
                  </Text>
                  <Text
                    style={[styles.poolAmount, { color: colors.text }]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.6}
                  >
                    {benefitText}
                  </Text>
                  <StatusPill label={coverageLabel} tone={coverageTone as any} />
                  <Text style={[styles.note, { color: colors.textMuted }]}>
                    {freqLabel} · {members.length || group.total_members || "—"} {t("groups.members")}
                  </Text>
                </View>
              </View>
              <View style={[styles.legend, { borderTopColor: colors.border }]}>
                {[
                  { label: t("groups.premium"), value: premiumText, color: colors.azure },
                  { label: t("groups.benefit"), value: benefitText, color: colors.warning },
                ].map((row) => (
                  <View key={row.label} style={styles.legendRow}>
                    <View style={[styles.legendDot, { backgroundColor: row.color }]} />
                    <Text style={[styles.legendLabel, { color: colors.text }]} numberOfLines={1}>{row.label}</Text>
                    <Text style={[styles.legendValue, { color: colors.text }]} numberOfLines={1}>{row.value}</Text>
                  </View>
                ))}
              </View>
            </Card>

            {/* Members + invite: real faces, honest invite slots when empty. */}
            <Card>
              <View style={styles.membersHead}>
                <Text style={[styles.cardTitle, { color: colors.text }]}>{t("groups.members")}</Text>
                <StatusPill
                  label={String(members.length || group.total_members || people.length || 0)}
                  tone="neutral"
                />
              </View>
              <View style={styles.stackRow}>
                {people.length > 0 ? (
                  <AvatarStack people={people} max={5} size={44} />
                ) : (
                  Array.from({ length: 5 }).map((_, i) => (
                    <Pressable
                      key={`slot-${i}`}
                      onPress={() => (isAgent || isLeader ? setInviteVisible(true) : handleInviteLink())}
                      accessibilityRole="button"
                      accessibilityLabel={t("groups.enrollMember")}
                      style={[styles.inviteSlot, { borderColor: colors.border }]}
                    >
                      <HugeiconsIcon icon={Add01Icon} size={18} color={colors.textMuted} strokeWidth={1.8} />
                    </Pressable>
                  ))
                )}
              </View>
              {people.length === 0 && (
                <Text style={[styles.note, { color: colors.textMuted }]}>{t("groups.noMembersIddirText")}</Text>
              )}
              <View style={[styles.actionsRow, styles.inviteActions]}>
                {(isAgent || isLeader) && (
                  <Pressable
                    onPress={() => setInviteVisible(true)}
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.inviteCta,
                      { backgroundColor: colors.azure, opacity: pressed ? 0.88 : 1 },
                    ]}
                  >
                    <HugeiconsIcon icon={Add01Icon} size={18} color={colors.onAzure} strokeWidth={2} />
                    <Text style={[styles.inviteCtaText, { color: colors.onAzure }]}>{t("groups.enrollMember")}</Text>
                  </Pressable>
                )}
                <Pressable
                  onPress={handleInviteLink}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.inviteCta,
                    { backgroundColor: colors.warning, opacity: pressed ? 0.88 : 1 },
                  ]}
                >
                  <HugeiconsIcon icon={Share01Icon} size={18} color="#1A1200" strokeWidth={1.9} />
                  <Text style={[styles.inviteCtaText, { color: "#1A1200" }]}>{t("groups.share")}</Text>
                </Pressable>
              </View>
              <View style={styles.copyWrap}>
                <Text style={[styles.label, { color: colors.textMuted }]}>{t("groups.groupCode")}</Text>
                <CopyChip
                  value={group.group_id}
                  label={t("groups.copy")}
                  onCopy={async (v) => {
                    await Clipboard.setStringAsync(v);
                    toast.show({ title: t("groups.copied"), tone: "success" });
                  }}
                />
              </View>
            </Card>

            {(isAgent || isLeader) && (
              <Card>
                <Text style={[styles.hubTitle, { color: colors.warning }]}>
                  {isAgent ? t("groups.facilitatorHub") : t("groups.managementHub")}
                </Text>
                <View style={styles.pillRow}>
                  <StatusPill label={t("groups.activeCount", { count: group.total_members || members.length || 0 })} tone="success" />
                  <StatusPill label={t("groups.claimsTotal", { count: claims.length })} tone="neutral" />
                  <StatusPill label={coverageLabel} tone={coverageTone as any} />
                </View>
              </Card>
            )}

            <SegmentBar
              label={t("groups.overview")}
              value={activeTab}
              onChange={(v) => setActiveTab(v as DetailTab)}
              options={[
                { value: "overview", label: t("groups.overview") },
                { value: "claims", label: t("groups.claimsCount", { count: claims.length }) },
                {
                  value: "members",
                  label: t("groups.membersCount", {
                    count: members.length || group.total_members || 0,
                  }),
                },
              ]}
            />

            {activeTab === "overview" && (
              <>
                <NoticeBar messages={[{ text: `${coverageLabel} — ${coverageText}` }]} />
                <SectionTitle title={t("groups.contributionRules")} />
                <Text style={[styles.note, { color: colors.textMuted }]}>{t("groups.regularContrib")}</Text>
                <MesobRow icon={Wallet02Icon} title={t("groups.amount")} subtitle={t("groups.requiredContrib")} trailing={<Text style={[styles.rowValue, { color: colors.text }]}>{premiumText}</Text>} />
                <MesobRow icon={Calendar03Icon} title={t("groups.frequency")} subtitle={t("groups.paymentSchedule")} trailing={<Text style={[styles.rowValue, { color: colors.text }]}>{freqLabel}</Text>} />
                <MesobRow icon={Calendar03Icon} title={t("groups.currentPeriod")} subtitle={t("groups.premiumPeriod")} trailing={<Text style={[styles.rowValue, { color: colors.text }]}>{currentPeriod()}</Text>} />
                <SectionTitle title={t("groups.benefitRules")} />
                <Text style={[styles.note, { color: colors.textMuted }]}>{t("groups.coverageProvides")}</Text>
                <MesobRow icon={Shield01Icon} title={t("groups.maxPayout")} subtitle={t("groups.maxBenefit")} trailing={<Text style={[styles.rowValue, { color: colors.text }]}>{benefitText}</Text>} />
                <MesobRow
                  icon={Shield01Icon}
                  title={t("groups.requirement")}
                  subtitle={t("groups.requiredCoverage")}
                  trailing={<StatusPill label={t("groups.activeCoverage")} tone="success" />}
                />
              </>
            )}

            {activeTab === "claims" && (
              <>
                <SectionTitle title={t("groups.claimsHistory")} />
                <Text style={[styles.note, { color: colors.textMuted }]}>{t("groups.claimsTrack")}</Text>
                {claimsLoading ? (
                  <SkeletonGroup accessibilityLabel={t("common.loading")}>
                    <View style={styles.skeletons}>
                      {[0, 1, 2].map((i) => (
                        <Skeleton key={i} height={64} radius={18} />
                      ))}
                    </View>
                  </SkeletonGroup>
                ) : claims.length === 0 ? (
                  <EmptyState
                    title={t("groups.noClaims")}
                    description={t("groups.noClaimsText")}
                    icon={<HugeiconsIcon icon={File01Icon} size={22} color={colors.warning} strokeWidth={1.7} />}
                    action={{ label: t("groups.fileClaim"), onPress: () => setFilingClaim(true) }}
                  />
                ) : (
                  <>
                    <Card>
                      <Timeline
                        events={claims.map((claim) => ({
                          key: claim.id,
                          title: `${claimTypeLabel(claim.type)} · ${claimLabel(claim.status)}`,
                          time: new Date(claim.created_at).toLocaleDateString("en-US", {
                            month: "short", day: "numeric", year: "numeric",
                          }),
                          description:
                            (claim.settled_minor ?? 0) > 0
                              ? `+ETB ${formatETB(claim.settled_minor, 0)}`
                              : undefined,
                          state:
                            claim.status === "SETTLED" || claim.status === "REJECTED"
                              ? ("done" as const)
                              : ("current" as const),
                        }))}
                      />
                    </Card>
                    {claims.map((claim) => (
                      <MesobRow
                        key={claim.id}
                        icon={File01Icon}
                        title={claimTypeLabel(claim.type)}
                        subtitle={new Date(claim.created_at).toLocaleDateString("en-US", {
                          month: "short", day: "numeric", year: "numeric",
                        })}
                        trailing={
                          <View style={styles.claimRight}>
                            {(claim.settled_minor ?? 0) > 0 && (
                              <Text style={[styles.rowValue, { color: colors.success }]}>
                                +ETB {formatETB(claim.settled_minor, 0)}
                              </Text>
                            )}
                            <StatusPill label={claimLabel(claim.status)} tone={claimTone(claim.status) as any} />
                          </View>
                        }
                      />
                    ))}
                  </>
                )}
              </>
            )}

            {activeTab === "members" && (
              <>
                <SectionTitle
                  title={t("groups.members")}
                  actionLabel={isAgent ? t("groups.enrollMember") : undefined}
                  onAction={isAgent ? () => setInviteVisible(true) : undefined}
                />
                <Text style={[styles.note, { color: colors.textMuted }]}>{t("groups.membersProtected")}</Text>
                {membersLoading ? (
                  <SkeletonGroup accessibilityLabel={t("common.loading")}>
                    <View style={styles.skeletons}>
                      {[0, 1, 2].map((i) => (
                        <Skeleton key={i} height={64} radius={18} />
                      ))}
                    </View>
                  </SkeletonGroup>
                ) : members.length === 0 ? (
                  <EmptyState
                    title={t("groups.noMembers")}
                    description={t("groups.noMembersIddirText")}
                    icon={<HugeiconsIcon icon={UserGroupIcon} size={22} color={colors.warning} strokeWidth={1.7} />}
                    action={
                      isAgent || isLeader
                        ? { label: t("groups.enrollMember"), onPress: () => setInviteVisible(true) }
                        : undefined
                    }
                  />
                ) : (
                  members.map((member, index) => {
                    const isMe = member.user_id === user?.userId;
                    const label =
                      member.name || member.msisdn || t("groups.memberN", { n: index + 1 });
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
                        <Avatar name={label} size={40} />
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.memberName, { color: colors.text }]} numberOfLines={1}>
                            {label}
                            {isMe ? ` (${t("groups.you")})` : ""}
                          </Text>
                          <Text style={[styles.note, { color: colors.textMuted }]}>
                            {member.msisdn || t("groups.activeMember")}
                          </Text>
                        </View>
                        {member.coverage_status && (
                          <StatusPill
                            label={
                              member.coverage_status === "ACTIVE" ? t("groups.active")
                              : member.coverage_status === "PAYMENT_DUE" ? t("groups.paymentDue")
                              : member.coverage_status === "LAPSED" ? t("groups.lapsed")
                              : member.coverage_status
                            }
                            tone={
                              member.coverage_status === "ACTIVE" ? "success"
                              : member.coverage_status === "PAYMENT_DUE" ? "warning"
                              : member.coverage_status === "LAPSED" ? "danger"
                              : "neutral"
                            }
                          />
                        )}
                      </View>
                    );
                    return isLeader && !isMe ? (
                      <SwipeRow
                        key={member.user_id || index}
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
                      <View key={member.user_id || index}>{row}</View>
                    );
                  })
                )}
              </>
            )}
          </ParallaxHeader>

          {/* Premium / claim CTA floats above the Liquid Tabs. */}
          <View
            style={[
              styles.bottomBar,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                bottom: 64 + Math.max(insets.bottom, 12) + 12,
              },
            ]}
          >
            <View style={styles.actionsRow}>
              {isMember && (
                <Pressable
                  onPress={openPayPremium}
                  disabled={payingPremium}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.actionTile,
                    { backgroundColor: colors.azure, opacity: pressed ? 0.88 : 1 },
                  ]}
                >
                  <HugeiconsIcon icon={Wallet02Icon} size={20} color={colors.onAzure} strokeWidth={1.8} />
                  <Text style={[styles.actionLabel, { color: colors.onAzure }]}>{t("groups.payPremium")}</Text>
                  <Text style={[styles.actionSub, { color: colors.onAzure }]}>{premiumText}</Text>
                </Pressable>
              )}
              <Pressable
                onPress={() => setFilingClaim(true)}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.actionTile,
                  { backgroundColor: colors.warning, opacity: pressed ? 0.88 : 1 },
                ]}
              >
                <HugeiconsIcon icon={File01Icon} size={20} color="#1A1200" strokeWidth={1.8} />
                <Text style={[styles.actionLabel, { color: "#1A1200" }]}>{t("groups.fileClaim")}</Text>
                <Text style={[styles.actionSub, { color: "#1A1200" }]}>{benefitText}</Text>
              </Pressable>
            </View>
          </View>

          <PopDialog
            visible={inviteVisible}
            onClose={() => !addMemberMutation.isPending && setInviteVisible(false)}
            title={t("groups.enrollMember")}
            message={t("groups.enrollSub")}
            actions={[
              { label: t("common.cancel"), onPress: () => setInviteVisible(false) },
              { label: t("groups.enroll"), tone: "primary", onPress: handleAddMemberSubmit },
            ]}
          >
            <View style={styles.dialogBody}>
              <PhoneField
                label={t("groups.phoneNumber")}
                value={invitePhone}
                onChangeText={setInvitePhone}
                autoFocus
              />
              <Text style={[styles.note, { color: colors.textMuted }]}>{t("groups.enrollHint")}</Text>
            </View>
          </PopDialog>

          <PopDialog
            visible={removeTarget !== null}
            onClose={() => setRemoveTarget(null)}
            title={t("groups.removeMember")}
            message={
              removeTarget ? t("groups.removeConfirmGroup", { name: removeTarget.label }) : undefined
            }
            actions={[
              { label: t("common.cancel"), onPress: () => setRemoveTarget(null) },
              {
                label: t("groups.remove"),
                tone: "danger",
                onPress: () => removeTarget && removeMemberMutation.mutate(removeTarget.id),
              },
            ]}
          />
        </View>
      </MorphSheet>
    </MorphSheet>
  );
}

const styles = StyleSheet.create({
  backRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 4,
  },
  backBtn: {
    width: 44, height: 44, borderRadius: 22,
    borderWidth: 1, alignItems: "center", justifyContent: "center",
  },
  // Ring pinned top-right: title block owns the bottom-left, never overlaps.
  heroArt: { flex: 1, alignItems: "flex-end", justifyContent: "flex-start", paddingRight: 20, paddingTop: 14 },
  heroGlow: { position: "absolute", top: -46, right: -30, width: 150, height: 150, borderRadius: 75 },
  heroRing: {
    width: 54, height: 54, borderRadius: 27, borderWidth: 2,
    alignItems: "center", justifyContent: "center",
  },
  // 140 clearance above floating tabs + room for the floating CTA bar.
  content: { paddingHorizontal: 20, paddingBottom: 228, gap: 12 },
  agendaRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  dateTile: {
    width: 58, height: 58, borderRadius: 16,
    alignItems: "center", justifyContent: "center",
  },
  dateDay: { fontSize: 20, fontWeight: "800", lineHeight: 24 },
  dateMonth: { fontSize: 11, fontWeight: "800", letterSpacing: 1.2 },
  heroLabel: { fontSize: 11, fontWeight: "800", letterSpacing: 1.6 },
  dueDate: { fontSize: 20, fontWeight: "800", letterSpacing: -0.4, marginTop: 4 },
  calendarWrap: { marginTop: 12 },
  donutRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  donutSide: { flex: 1, gap: 7, alignItems: "flex-start" },
  poolAmount: { fontSize: 21, fontWeight: "800", letterSpacing: -0.4 },
  legend: { borderTopWidth: 1, marginTop: 14, paddingTop: 6 },
  legendRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 7 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendLabel: { flex: 1, fontSize: 13.5, fontWeight: "600" },
  legendValue: { fontSize: 13.5, fontWeight: "800" },
  membersHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  cardTitle: { fontSize: 16, fontWeight: "800" },
  stackRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8, marginTop: 12 },
  inviteSlot: {
    width: 44, height: 44, borderRadius: 22, borderWidth: 1.5,
    borderStyle: "dashed", alignItems: "center", justifyContent: "center",
  },
  inviteActions: { marginTop: 14 },
  inviteCta: {
    flex: 1, minHeight: 52, borderRadius: 16, flexDirection: "row",
    alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 10,
  },
  inviteCtaText: { fontSize: 14, fontWeight: "800" },
  bottomBar: {
    position: "absolute", left: 16, right: 16,
    borderWidth: 1, borderRadius: 24, padding: 12,
    shadowColor: "#000000", shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.14, shadowRadius: 24, elevation: 10,
  },
  pillRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8, marginTop: 12 },
  label: { fontSize: 12, fontWeight: "700" },
  note: { fontSize: 12.5, lineHeight: 17 },
  center: { textAlign: "center" },
  copyWrap: { gap: 8, marginTop: 14 },
  actionsRow: { flexDirection: "row", gap: 10 },
  actionTile: {
    flex: 1, minHeight: 86, borderRadius: 18, padding: 14,
    justifyContent: "space-between", gap: 6,
  },
  actionLabel: { fontSize: 14, fontWeight: "800" },
  actionSub: { fontSize: 12, fontWeight: "700", opacity: 0.85 },
  hubTitle: { fontSize: 12, fontWeight: "800", letterSpacing: 0.8 },
  rowValue: { fontSize: 14, fontWeight: "800" },
  claimRight: { alignItems: "flex-end", gap: 5 },
  skeletons: { gap: 10 },
  memberRow: {
    flexDirection: "row", alignItems: "center", gap: 12,
    borderWidth: 1, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 10,
  },
  memberName: { fontSize: 15, fontWeight: "800" },
  sheetContent: { paddingHorizontal: 20, paddingBottom: 40, gap: 14 },
  sheetTitle: { fontSize: 21, fontWeight: "800", letterSpacing: -0.3 },
  moneyText: { fontSize: 32 },
  summaryRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 8, gap: 16 },
  summaryLabel: { fontSize: 13.5 },
  summaryValue: { fontSize: 14, fontWeight: "800" },
  ctaWrap: { alignItems: "center" },
  dialogBody: { gap: 10 },
});
