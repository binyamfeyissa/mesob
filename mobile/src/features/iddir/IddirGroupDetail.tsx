/**
 * Iddir group detail — Kinetik Phase 2.
 * ParallaxHeader, SegmentBar overview/claims/members, Timeline claims,
 * MonthCalendar claim dates, MorphSheet premium (MoneyField -> summary ->
 * PIN -> status -> confetti). Queries/mutations/payloads preserved.
 * Premium amount is fixed by the group (payload: {period, idempotency_key}).
 */
import { useState } from "react";
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Clipboard from "expo-clipboard";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HugeiconsIcon } from "@hugeicons/react-native";
import {
  Add01Icon, ArrowLeft01Icon, Calendar03Icon, Coins01Icon, Delete01Icon,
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
  Avatar, Card, Header, MesobRow, PhoneField, PinDots, PinPad, SectionTitle,
  StatusPill, TAB_BAR_CLEARANCE, formatETB, isValidEthiopianMobile, toMsisdn, useToast,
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
              label={t("groups.premium")}
              currency="ETB"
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

  if (filingClaim) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background, paddingTop: insets.top + 12 }]}>
        <View style={styles.headPad}>
          <Header title={t("groups.fileClaim")} onBack={() => setFilingClaim(false)} />
        </View>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Card>
            <View style={styles.claimIntro}>
              <View style={[styles.iconWrap, { backgroundColor: colors.azureSoft }]}>
                <HugeiconsIcon icon={File01Icon} size={22} color={colors.azure} strokeWidth={1.7} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.cardTitle, { color: colors.text }]}>{t("groups.claimIntroTitle")}</Text>
                <Text style={[styles.note, { color: colors.textMuted }]}>{t("groups.claimIntroText")}</Text>
              </View>
            </View>
          </Card>
          <Card>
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
          </Card>
        </ScrollView>
      </View>
    );
  }

  return (
    <MorphSheet
      open={payOpen}
      onOpenChange={setPayOpen}
      sheet={paySheet}
      snapPoints={[0.62, 0.94]}
      accessibilityLabel={t("groups.payPremium")}
    >
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <ParallaxHeader
          title={group.name}
          subtitle={group.description || t("groups.communityProtection")}
          headerHeight={210}
          header={
            <View style={[styles.heroArt, { backgroundColor: colors.azureSoft }]}>
              <HugeiconsIcon icon={Shield01Icon} size={72} color={colors.azure} strokeWidth={1.2} />
            </View>
          }
          contentContainerStyle={styles.content}
        >
          <Card>
            <View style={styles.balanceRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.label, { color: colors.textMuted }]}>{t("groups.benefitPayout")}</Text>
                <Text style={[styles.balance, { color: colors.text }]}>{benefitText}</Text>
              </View>
              {people.length > 0 ? (
                <AvatarStack people={people} max={4} size={32} />
              ) : (
                <StatusPill label={coverageLabel} tone={coverageTone as any} />
              )}
            </View>
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <View style={styles.metricsRow}>
              <View style={styles.metric}>
                <HugeiconsIcon icon={Coins01Icon} size={16} color={colors.azure} strokeWidth={1.7} />
                <Text style={[styles.label, { color: colors.textMuted }]}>{t("groups.contribution")}</Text>
                <Text style={[styles.metricValue, { color: colors.text }]}>{premiumText}</Text>
              </View>
              <View style={styles.metric}>
                <HugeiconsIcon icon={Calendar03Icon} size={16} color={colors.azure} strokeWidth={1.7} />
                <Text style={[styles.label, { color: colors.textMuted }]}>{t("groups.frequency")}</Text>
                <Text style={[styles.metricValue, { color: colors.text }]}>{freqLabel}</Text>
              </View>
              <View style={styles.metric}>
                <HugeiconsIcon icon={UserGroupIcon} size={16} color={colors.azure} strokeWidth={1.7} />
                <Text style={[styles.label, { color: colors.textMuted }]}>{t("groups.members")}</Text>
                <Text style={[styles.metricValue, { color: colors.text }]}>
                  {members.length || group.total_members || "—"}
                </Text>
              </View>
            </View>
            <View style={styles.actionsRow}>
              {isMember && (
                <Pressable
                  onPress={openPayPremium}
                  disabled={payingPremium}
                  accessibilityRole="button"
                  style={[styles.primaryBtn, { backgroundColor: colors.ember }]}
                >
                  <HugeiconsIcon icon={Wallet02Icon} size={16} color={colors.onEmber} strokeWidth={1.8} />
                  <Text style={[styles.primaryText, { color: colors.onEmber }]}>{t("groups.payPremium")}</Text>
                </Pressable>
              )}
              <Pressable
                onPress={() => setFilingClaim(true)}
                accessibilityRole="button"
                style={[styles.secondaryBtn, { backgroundColor: colors.surfaceSunken, borderColor: colors.border }]}
              >
                <HugeiconsIcon icon={File01Icon} size={16} color={colors.azure} strokeWidth={1.8} />
                <Text style={[styles.secondaryText, { color: colors.text }]}>{t("groups.fileClaim")}</Text>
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
              <Text style={[styles.hubTitle, { color: colors.azure }]}>
                {isAgent ? t("groups.facilitatorHub") : t("groups.managementHub")}
              </Text>
              <View style={styles.pillRow}>
                <StatusPill label={t("groups.activeCount", { count: group.total_members || members.length || 0 })} tone="success" />
                <StatusPill label={t("groups.claimsTotal", { count: claims.length })} tone="neutral" />
                <StatusPill label={coverageLabel} tone={coverageTone as any} />
              </View>
              <View style={styles.actionsRow}>
                <Pressable
                  onPress={() => setInviteVisible(true)}
                  accessibilityRole="button"
                  style={[styles.primaryBtn, { backgroundColor: colors.ember }]}
                >
                  <HugeiconsIcon icon={Add01Icon} size={16} color={colors.onEmber} strokeWidth={1.8} />
                  <Text style={[styles.primaryText, { color: colors.onEmber }]}>{t("groups.enrollMember")}</Text>
                </Pressable>
                <Pressable
                  onPress={handleInviteLink}
                  accessibilityRole="button"
                  style={[styles.secondaryBtn, { backgroundColor: colors.surfaceSunken, borderColor: colors.border }]}
                >
                  <HugeiconsIcon icon={Share01Icon} size={16} color={colors.azure} strokeWidth={1.8} />
                  <Text style={[styles.secondaryText, { color: colors.text }]}>{t("groups.share")}</Text>
                </Pressable>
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
              {claimDates.length > 0 && (
                <>
                  <SectionTitle title={t("groups.schedule")} />
                  <Card>
                    <MonthCalendar
                      value={selectedDate ?? claimDates[0]!}
                      onChange={setSelectedDate}
                      initialMonth={claimDates[0]!}
                      marked={claimDates}
                    />
                  </Card>
                </>
              )}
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
                  icon={<HugeiconsIcon icon={File01Icon} size={22} color={colors.azure} strokeWidth={1.7} />}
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
                  icon={<HugeiconsIcon icon={UserGroupIcon} size={22} color={colors.azure} strokeWidth={1.7} />}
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

        <Pressable
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel={t("groups.back")}
          style={[
            styles.backBtn,
            { top: insets.top + 10, backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <HugeiconsIcon icon={ArrowLeft01Icon} size={20} color={colors.text} strokeWidth={1.8} />
        </Pressable>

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
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  headPad: { paddingHorizontal: 20 },
  heroArt: { flex: 1, alignItems: "center", justifyContent: "center" },
  content: { paddingHorizontal: 20, paddingBottom: TAB_BAR_CLEARANCE + 60, gap: 12 },
  backBtn: {
    position: "absolute", left: 16, width: 44, height: 44, borderRadius: 22,
    borderWidth: 1, alignItems: "center", justifyContent: "center", zIndex: 5,
  },
  balanceRow: { flexDirection: "row", alignItems: "flex-start", gap: 14 },
  label: { fontSize: 12, fontWeight: "700" },
  balance: { fontSize: 27, fontWeight: "800", letterSpacing: -0.5, marginTop: 3 },
  note: { fontSize: 12.5, lineHeight: 17 },
  center: { textAlign: "center" },
  divider: { height: 1, marginVertical: 14 },
  metricsRow: { flexDirection: "row", gap: 10 },
  metric: { flex: 1, alignItems: "center", gap: 4 },
  metricValue: { fontSize: 13.5, fontWeight: "800" },
  actionsRow: { flexDirection: "row", gap: 10, marginTop: 14 },
  primaryBtn: {
    flex: 1, minHeight: 48, borderRadius: 14, flexDirection: "row",
    alignItems: "center", justifyContent: "center", gap: 7,
  },
  primaryText: { fontSize: 13, fontWeight: "800" },
  secondaryBtn: {
    flex: 1, minHeight: 48, borderRadius: 14, borderWidth: 1, flexDirection: "row",
    alignItems: "center", justifyContent: "center", gap: 7,
  },
  secondaryText: { fontSize: 13, fontWeight: "800" },
  copyWrap: { gap: 8, marginTop: 14 },
  hubTitle: { fontSize: 12, fontWeight: "800", letterSpacing: 0.8 },
  pillRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
  rowValue: { fontSize: 14, fontWeight: "800" },
  claimRight: { alignItems: "flex-end", gap: 5 },
  skeletons: { gap: 10 },
  memberRow: {
    flexDirection: "row", alignItems: "center", gap: 12,
    borderWidth: 1, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 10,
  },
  memberName: { fontSize: 15, fontWeight: "800" },
  claimIntro: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  iconWrap: { width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center" },
  cardTitle: { fontSize: 16, fontWeight: "800", marginBottom: 3 },
  sheetContent: { paddingHorizontal: 20, paddingBottom: 36, gap: 14 },
  sheetTitle: { fontSize: 21, fontWeight: "800", letterSpacing: -0.3 },
  summaryRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 8, gap: 16 },
  summaryLabel: { fontSize: 13.5 },
  summaryValue: { fontSize: 14, fontWeight: "800" },
  ctaWrap: { alignItems: "center" },
  dialogBody: { gap: 10 },
});
