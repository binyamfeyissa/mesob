import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "../../api/client";
import { useAuthStore } from "../../lib/authStore";
import { generateCaptureKey } from "../../sync/idempotency";
import { FileClaimForm } from "./FileClaimForm";
import { PhoneInput, toFullMsisdn } from "../../components/PhoneInput";
import { HugeiconsIcon } from "@hugeicons/react-native";
import {
  Add01Icon,
  Alert01Icon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  Calendar03Icon,
  CheckmarkCircle02Icon,
  Coins01Icon,
  File01Icon,
  Notification01Icon,
  Share01Icon,
  Shield01Icon,
  UserGroupIcon,
  Wallet02Icon,
} from "@hugeicons/core-free-icons";
import { colors, spacing, radius, shadow } from "../../theme/tokens";

export interface IddirGroupData {
  group_id: string;
  name: string;
  description: string;
  total_members: number;
  premium_minor: number;
  benefit_minor: number;
  frequency: string;
  coverage_status: string;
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

const CLAIM_COLOR: Record<string, string> = {
  UNDER_REVIEW: colors.warning,
  APPROVED: colors.success,
  REJECTED: colors.error,
  SETTLED: colors.primary,
};

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

function currentPeriod(): string {
  const now = new Date();

  return `${now.getFullYear()}-${String(
    now.getMonth() + 1
  ).padStart(2, "0")}`;
}

function formatETB(minor: number): string {
  const amount = (Number(minor) || 0) / 100;

  return `ETB ${amount.toLocaleString("en-US", {
    maximumFractionDigits: 0,
  })}`;
}

function formatFrequency(frequency: string): string {
  if (!frequency) return "Regular";

  return (
    frequency.charAt(0).toUpperCase() +
    frequency.slice(1).toLowerCase()
  );
}

function formatStatus(status: string): string {
  switch (status) {
    case "ACTIVE":
      return "Coverage Active";

    case "PAYMENT_DUE":
      return "Payment Due";

    case "LAPSED":
      return "Lapsed";

    default:
      return status
        ? status
          .replace(/_/g, " ")
          .toLowerCase()
          .replace(/\b\w/g, (letter) =>
            letter.toUpperCase()
          )
        : "Unknown";
  }
}

function getCoverageStatus(status: string) {
  switch (status) {
    case "ACTIVE":
      return {
        label: "Coverage Active",
        shortLabel: "Active",
        color: "#059669",
        background: "#ECFDF5",
        border: "#A7F3D0",
        icon: CheckmarkCircle02Icon,
      };

    case "PAYMENT_DUE":
      return {
        label: "Payment Due",
        shortLabel: "Due",
        color: "#D97706",
        background: "#FFF7ED",
        border: "#FED7AA",
        icon: Alert01Icon,
      };

    case "LAPSED":
      return {
        label: "Coverage Lapsed",
        shortLabel: "Lapsed",
        color: "#DC2626",
        background: "#FEF2F2",
        border: "#FECACA",
        icon: Alert01Icon,
      };

    case "FACILITATOR":
      return {
        label: "Facilitator (Non-Contributing)",
        shortLabel: "Facilitator",
        color: "#173B8F",
        background: "#EFF6FF",
        border: "#DBEAFE",
        icon: CheckmarkCircle02Icon,
      };

    default:
      return {
        label: formatStatus(status),
        shortLabel: formatStatus(status),
        color: "#64748B",
        background: "#F8FAFC",
        border: "#E2E8F0",
        icon: Alert01Icon,
      };
  }
}

function getClaimStatus(status: string) {
  const color =
    CLAIM_COLOR[status] ?? "#64748B";

  switch (status) {
    case "UNDER_REVIEW":
      return {
        label: "Under Review",
        color,
        background: "#FFF7ED",
      };

    case "APPROVED":
      return {
        label: "Approved",
        color,
        background: "#ECFDF5",
      };

    case "REJECTED":
      return {
        label: "Rejected",
        color,
        background: "#FEF2F2",
      };

    case "SETTLED":
      return {
        label: "Settled",
        color,
        background: "#EEF4FF",
      };

    default:
      return {
        label: status
          ? status
            .replace(/_/g, " ")
            .toLowerCase()
            .replace(/\b\w/g, (letter) =>
              letter.toUpperCase()
            )
          : "Unknown",
        color,
        background: "#F8FAFC",
      };
  }
}

/* ========================================================================== */
/* Component                                                                  */
/* ========================================================================== */

export function IddirGroupDetail({
  group,
  onBack,
}: Props) {
  const [activeTab, setActiveTab] =
    useState<DetailTab>("overview");

  const [filingClaim, setFilingClaim] =
    useState(false);

  const [payingPremium, setPayingPremium] =
    useState(false);

  const queryClient = useQueryClient();

  /* ------------------------------------------------------------------------ */
  /* Claims                                                                   */
  /* ------------------------------------------------------------------------ */

  const {
    data: claimsData,
    isLoading: claimsLoading,
    isFetching: claimsFetching,
    refetch: refetchClaims,
  } = useQuery({
    queryKey: [
      "iddir-claims",
      group.group_id,
    ],
    queryFn: () =>
      apiFetch<{ data: ClaimRow[] }>(
        `/iddir/groups/${group.group_id}/claims`
      ),
  });

  const claims = claimsData?.data ?? [];

  /* ------------------------------------------------------------------------ */
  /* Status                                                                   */
  /* ------------------------------------------------------------------------ */

  const { user } = useAuthStore();
  const isAgent = user?.role === "AGENT";
  const isMember = group.coverage_status && group.coverage_status !== "NONE";
  const isLeader = group.leader_id === user?.userId;

  const [inviteModalVisible, setInviteModalVisible] = useState(false);
  const [invitePhone, setInvitePhone] = useState("");

  /* ------------------------------------------------------------------------ */
  /* Members                                                                  */
  /* ------------------------------------------------------------------------ */

  const {
    data: membersData,
    isLoading: membersLoading,
  } = useQuery({
    queryKey: ["iddir-members", group.group_id],
    queryFn: () =>
      apiFetch<{ data: MemberRow[] }>(
        `/iddir/groups/${group.group_id}/members`
      ),
  });

  const rawMembers = (membersData as any)?.data?.members || (membersData as any)?.data || (membersData as any)?.members || membersData;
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
      setInviteModalVisible(false);
      setInvitePhone("");
      Alert.alert("Success", "Member added to Iddir group!");
    },
    onError: (error: any) => {
      Alert.alert("Failed", error?.message || "Could not add member to Iddir group.");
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
      Alert.alert("Removed", "Member removed from Iddir group.");
    },
    onError: (error: any) => {
      Alert.alert("Failed", error?.message || "Could not remove member.");
    },
  });

  async function handleInviteLink() {
    const code = group.group_id;
    try {
      await Share.share({
        message: `Join our Iddir Insurance Group "${group.name}" on Mesob Wallet! Group Code: ${code}`,
      });
    } catch (error) {
      Alert.alert("Group Code", `Group Code: ${code}`);
    }
  }

  function handleAddMemberSubmit() {
    const fullMsisdn = toFullMsisdn(invitePhone);
    if (!fullMsisdn || fullMsisdn.length < 13) {
      Alert.alert("Phone Number Required", "Please enter a valid 9-digit Ethiopian phone number.");
      return;
    }
    addMemberMutation.mutate(fullMsisdn);
  }

  function handleRemoveMember(targetUserId: string, label: string) {
    Alert.alert("Remove Member", `Are you sure you want to remove ${label} from this group?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: () => removeMemberMutation.mutate(targetUserId) },
    ]);
  }

  const status = getCoverageStatus(
    group.coverage_status
  );

  const StatusIcon = status.icon;

  /* ------------------------------------------------------------------------ */
  /* Payment                                                                  */
  /* ------------------------------------------------------------------------ */

  async function handlePayPremium() {
    const period = currentPeriod();

    Alert.alert(
      "Pay Premium",
      `Pay ${formatETB(
        group.premium_minor
      )} for ${period}?`,
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Pay",
          onPress: async () => {
            setPayingPremium(true);

            try {
              await apiFetch(
                `/iddir/groups/${group.group_id}/premium`,
                {
                  method: "POST",
                  body: JSON.stringify({
                    period,
                    idempotency_key:
                      generateCaptureKey(),
                  }),
                }
              );

              queryClient.invalidateQueries({
                queryKey: ["iddir-groups"],
              });

              Alert.alert(
                "Premium Paid",
                `Coverage renewed for ${period}.`
              );
            } catch (e: any) {
              Alert.alert(
                "Payment Failed",
                e?.message ||
                "We couldn't process your payment."
              );
            } finally {
              setPayingPremium(false);
            }
          },
        },
      ]
    );
  }

  /* ------------------------------------------------------------------------ */
  /* File claim                                                               */
  /* ------------------------------------------------------------------------ */

  if (filingClaim) {
    return (
      <View style={styles.screen}>


        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={
            styles.claimFormContent
          }
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.claimIntro}>
            <View style={styles.claimIntroIcon}>
              <HugeiconsIcon
                icon={File01Icon}
                size={25}
                color={colors.primary}
              />
            </View>

            <View style={styles.claimIntroText}>
              <Text style={styles.claimIntroTitle}>
                Request your Iddir benefit
              </Text>

              <Text
                style={styles.claimIntroDescription}
              >
                Provide the required information
                below. Your claim will be reviewed
                by the group.
              </Text>
            </View>
          </View>

          <View style={styles.formCard}>
            <FileClaimForm
              groupId={group.group_id}
              onFiled={(claimId) => {
                setFilingClaim(false);

                refetchClaims();

                setActiveTab("claims");

                Alert.alert(
                  "Claim Filed",
                  `Claim ID: …${claimId.slice(
                    -8
                  )}\nWe will review and notify you.`
                );
              }}
            />
          </View>
        </ScrollView>
      </View>
    );
  }

  /* ======================================================================== */
  /* Main detail screen                                                        */
  /* ======================================================================== */

  return (
    <View style={styles.screen}>


      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={claimsFetching}
            onRefresh={refetchClaims}
            tintColor={colors.primary}
          />
        }
      >
        {/* ---------------------------------------------------------------- */}
        {/* Hero                                                             */}
        {/* ---------------------------------------------------------------- */}

        <View style={styles.heroCard}>
          <View style={styles.heroTop}>
            <View style={styles.heroIdentity}>
              <View style={styles.heroIcon}>
                <HugeiconsIcon
                  icon={Shield01Icon}
                  size={24}
                  color="#173B8F"
                />
              </View>

              <View style={styles.heroNameWrap}>
                <Text style={styles.heroName} numberOfLines={1}>
                  {group.name}
                </Text>

                <Text style={styles.heroDescription} numberOfLines={1}>
                  {group.description || "Community protection group"}
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.statusBadge,
                {
                  backgroundColor: status.background,
                  borderColor: status.border,
                },
              ]}
            >
              <HugeiconsIcon
                icon={StatusIcon}
                size={12}
                color={status.color}
              />

              <Text style={[styles.statusBadgeText, { color: status.color }]}>
                {status.shortLabel}
              </Text>
            </View>
          </View>

          {/* Key Metrics Row */}
          <View style={styles.heroMetricsGrid}>
            <View style={styles.heroMetricItem}>
              <Text style={styles.heroMetricLabel}>MAX BENEFIT</Text>
              <Text style={styles.heroMetricValue}>
                {formatETB(group.benefit_minor)}
              </Text>
            </View>

            <View style={styles.heroMetricDivider} />

            <View style={styles.heroMetricItem}>
              <Text style={styles.heroMetricLabel}>PREMIUM</Text>
              <Text style={styles.heroMetricValue}>
                {formatETB(group.premium_minor)}
              </Text>
            </View>

            <View style={styles.heroMetricDivider} />

            <View style={styles.heroMetricItem}>
              <Text style={styles.heroMetricLabel}>FREQUENCY</Text>
              <Text style={styles.heroMetricValue}>
                {formatFrequency(group.frequency)}
              </Text>
            </View>
          </View>

          {/* Actions */}
          <View style={styles.actionsRow}>
            {isMember && (
              <Pressable
                style={({ pressed }) => [
                  styles.primaryAction,
                  payingPremium && styles.actionDisabled,
                  pressed && !payingPremium && styles.actionPressed,
                ]}
                onPress={handlePayPremium}
                disabled={payingPremium}
              >
                {payingPremium ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <>
                    <HugeiconsIcon
                      icon={Wallet02Icon}
                      size={16}
                      color="#FFFFFF"
                    />
                    <Text style={styles.primaryActionText}>Pay Premium</Text>
                  </>
                )}
              </Pressable>
            )}

            <Pressable
              style={({ pressed }) => [
                styles.secondaryAction,
                pressed && styles.actionPressed,
              ]}
              onPress={() => setFilingClaim(true)}
            >
              <HugeiconsIcon
                icon={File01Icon}
                size={16}
                color={colors.primary}
              />
              <Text style={styles.secondaryActionText}>File Claim</Text>
            </Pressable>
          </View>
        </View>

        {/* ---------------------------------------------------------------- */}
        {/* Agent Facilitator Control Hub                                    */}
        {/* ---------------------------------------------------------------- */}

        {(isAgent || isLeader) && (
          <View style={styles.agentCard}>
            <View style={styles.agentCardHeaderRow}>
              <View style={styles.agentBadgeContainer}>
                <Text style={styles.agentBadgeText}>
                  {isAgent ? "FACILITATOR HUB" : "MANAGEMENT HUB"}
                </Text>
              </View>
              <Text style={styles.agentSubHeader}>Group Management</Text>
            </View>

            <View style={styles.agentCompactMetricsRow}>
              <View style={styles.agentCompactMetric}>
                <Text style={styles.agentMetricLabel}>MEMBERS</Text>
                <Text style={styles.agentMetricValue}>
                  {group.total_members || 1} Active
                </Text>
              </View>

              <View style={styles.agentMetricDivider} />

              <View style={styles.agentCompactMetric}>
                <Text style={styles.agentMetricLabel}>CLAIMS</Text>
                <Text style={styles.agentMetricValue}>
                  {claims.length} Claims
                </Text>
              </View>

              <View style={styles.agentMetricDivider} />

              <View style={styles.agentCompactMetric}>
                <Text style={styles.agentMetricLabel}>STATUS</Text>
                <Text style={styles.agentMetricValue}>
                  {status.shortLabel}
                </Text>
              </View>
            </View>

            <View style={styles.agentActionRow}>
              <Pressable
                style={({ pressed }) => [
                  styles.agentPrimaryAction,
                  pressed && styles.actionPressed,
                ]}
                onPress={() => setInviteModalVisible(true)}
              >
                <HugeiconsIcon icon={Add01Icon} size={16} color="#FFFFFF" />
                <Text style={styles.agentPrimaryActionText}>Add Member</Text>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.agentSecondaryAction,
                  pressed && styles.actionPressed,
                ]}
                onPress={handleInviteLink}
              >
                <HugeiconsIcon icon={Share01Icon} size={16} color="#173B8F" />
                <Text style={styles.agentSecondaryActionText}>Share Code</Text>
              </Pressable>
            </View>
          </View>
        )}

        {/* ---------------------------------------------------------------- */}
        {/* Tabs                                                             */}
        {/* ---------------------------------------------------------------- */}

        <View style={styles.tabsWrapper}>
          <Pressable
            style={[
              styles.tab,
              activeTab === "overview" && styles.tabActive,
            ]}
            onPress={() => setActiveTab("overview")}
          >
            <HugeiconsIcon
              icon={Shield01Icon}
              size={16}
              color={activeTab === "overview" ? colors.primary : "#94A3B8"}
            />
            <Text
              style={[
                styles.tabText,
                activeTab === "overview" && styles.tabTextActive,
              ]}
            >
              Overview
            </Text>
          </Pressable>

          <Pressable
            style={[
              styles.tab,
              activeTab === "claims" && styles.tabActive,
            ]}
            onPress={() => setActiveTab("claims")}
          >
            <HugeiconsIcon
              icon={File01Icon}
              size={16}
              color={activeTab === "claims" ? colors.primary : "#94A3B8"}
            />
            <Text
              style={[
                styles.tabText,
                activeTab === "claims" && styles.tabTextActive,
              ]}
            >
              Claims ({claims.length})
            </Text>
          </Pressable>

          <Pressable
            style={[
              styles.tab,
              activeTab === "members" && styles.tabActive,
            ]}
            onPress={() => setActiveTab("members")}
          >
            <HugeiconsIcon
              icon={UserGroupIcon}
              size={16}
              color={activeTab === "members" ? colors.primary : "#94A3B8"}
            />
            <Text
              style={[
                styles.tabText,
                activeTab === "members" && styles.tabTextActive,
              ]}
            >
              Members ({(members || []).length || group.total_members || 1})
            </Text>
          </Pressable>
        </View>

        {/* ================================================================== */}
        {/* OVERVIEW                                                           */}
        {/* ================================================================== */}

        {activeTab === "overview" && (
          <View style={styles.contentSection}>
            {/* ------------------------------------------------------------ */}
            {/* Coverage status                                               */}
            {/* ------------------------------------------------------------ */}

            <View style={styles.coverageCard}>
              <View
                style={[
                  styles.coverageStatusIcon,
                  {
                    backgroundColor:
                      status.background,
                  },
                ]}
              >
                <HugeiconsIcon
                  icon={StatusIcon}
                  size={22}
                  color={status.color}
                />
              </View>

              <View style={styles.coverageCopy}>
                <Text style={styles.coverageTitle}>
                  {status.label}
                </Text>

                <Text
                  style={styles.coverageDescription}
                >
                  {group.coverage_status ===
                    "ACTIVE"
                    ? "Your group protection is currently active."
                    : group.coverage_status ===
                      "PAYMENT_DUE"
                      ? "Make your premium payment to keep your coverage active."
                      : group.coverage_status ===
                        "LAPSED"
                        ? "Your coverage is currently inactive. Pay your premium to renew it."
                        : "Check your group status for the latest coverage information."}
                </Text>
              </View>
            </View>

            {/* ------------------------------------------------------------ */}
            {/* Contribution rules                                            */}
            {/* ------------------------------------------------------------ */}

            <View style={styles.sectionBlock}>
              <View style={styles.sectionHeading}>
                <View>
                  <Text style={styles.sectionTitle}>
                    Contribution Rules
                  </Text>

                  <Text
                    style={styles.sectionSubtitle}
                  >
                    Your regular contribution
                  </Text>
                </View>

                <View
                  style={styles.sectionHeadingIcon}
                >
                  <HugeiconsIcon
                    icon={Wallet02Icon}
                    size={17}
                    color={colors.primary}
                  />
                </View>
              </View>

              <View style={styles.rulesCard}>
                <View style={styles.ruleRow}>
                  <View style={styles.ruleLabelWrap}>
                    <Text style={styles.ruleLabel}>
                      Amount
                    </Text>

                    <Text
                      style={styles.ruleDescription}
                    >
                      Required contribution
                    </Text>
                  </View>

                  <Text style={styles.ruleValue}>
                    {formatETB(
                      group.premium_minor
                    )}
                  </Text>
                </View>

                <View style={styles.ruleDivider} />

                <View style={styles.ruleRow}>
                  <View style={styles.ruleLabelWrap}>
                    <Text style={styles.ruleLabel}>
                      Frequency
                    </Text>

                    <Text
                      style={styles.ruleDescription}
                    >
                      Payment schedule
                    </Text>
                  </View>

                  <Text style={styles.ruleValue}>
                    {formatFrequency(
                      group.frequency
                    )}
                  </Text>
                </View>

                <View style={styles.ruleDivider} />

                <View style={styles.ruleRow}>
                  <View style={styles.ruleLabelWrap}>
                    <Text style={styles.ruleLabel}>
                      Current Period
                    </Text>

                    <Text
                      style={styles.ruleDescription}
                    >
                      Premium period
                    </Text>
                  </View>

                  <Text style={styles.ruleValue}>
                    {currentPeriod()}
                  </Text>
                </View>
              </View>
            </View>

            {/* ------------------------------------------------------------ */}
            {/* Benefit rules                                                 */}
            {/* ------------------------------------------------------------ */}

            <View style={styles.sectionBlock}>
              <View style={styles.sectionHeading}>
                <View>
                  <Text style={styles.sectionTitle}>
                    Benefit Rules
                  </Text>

                  <Text
                    style={styles.sectionSubtitle}
                  >
                    What your coverage provides
                  </Text>
                </View>

                <View
                  style={[
                    styles.sectionHeadingIcon,
                    styles.greenSectionIcon,
                  ]}
                >
                  <HugeiconsIcon
                    icon={Shield01Icon}
                    size={17}
                    color="#059669"
                  />
                </View>
              </View>

              <View style={styles.rulesCard}>
                <View style={styles.ruleRow}>
                  <View style={styles.ruleLabelWrap}>
                    <Text style={styles.ruleLabel}>
                      Maximum Payout
                    </Text>

                    <Text
                      style={styles.ruleDescription}
                    >
                      Maximum benefit amount
                    </Text>
                  </View>

                  <Text
                    style={[
                      styles.ruleValue,
                      styles.benefitRuleValue,
                    ]}
                  >
                    {formatETB(
                      group.benefit_minor
                    )}
                  </Text>
                </View>

                <View style={styles.ruleDivider} />

                <View style={styles.ruleRow}>
                  <View style={styles.ruleLabelWrap}>
                    <Text style={styles.ruleLabel}>
                      Requirement
                    </Text>

                    <Text
                      style={styles.ruleDescription}
                    >
                      Required coverage status
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.requirementBadge,
                      {
                        backgroundColor:
                          "#ECFDF5",
                      },
                    ]}
                  >
                    <Text
                      style={
                        styles.requirementText
                      }
                    >
                      Active Coverage
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          </View>
        )}

        {/* ================================================================== */}
        {/* CLAIMS                                                             */}
        {/* ================================================================== */}

        {activeTab === "claims" && (
          <View style={styles.contentSection}>
            <View style={styles.sectionHeading}>
              <View>
                <Text style={styles.sectionTitle}>
                  Claims History
                </Text>

                <Text
                  style={styles.sectionSubtitle}
                >
                  Track requests made for this Iddir
                </Text>
              </View>

              <View
                style={styles.claimsCountBadge}
              >
                <Text
                  style={
                    styles.claimsCountText
                  }
                >
                  {claims.length}
                </Text>
              </View>
            </View>

            {claimsLoading ? (
              <View style={styles.claimLoadingCard}>
                <ActivityIndicator
                  color={colors.primary}
                />

                <Text
                  style={styles.claimLoadingText}
                >
                  Loading claims...
                </Text>
              </View>
            ) : claims.length === 0 ? (
              <View style={styles.emptyCard}>
                <View style={styles.emptyIcon}>
                  <HugeiconsIcon
                    icon={File01Icon}
                    size={27}
                    color="#64748B"
                  />
                </View>

                <Text style={styles.emptyTitle}>
                  No claims yet
                </Text>

                <Text
                  style={styles.emptyDescription}
                >
                  You haven't filed any claims for
                  this Iddir group.
                </Text>

                <Pressable
                  style={({ pressed }) => [
                    styles.emptyAction,
                    pressed &&
                    styles.actionPressed,
                  ]}
                  onPress={() =>
                    setFilingClaim(true)
                  }
                >
                  <HugeiconsIcon
                    icon={File01Icon}
                    size={17}
                    color="#FFFFFF"
                  />

                  <Text
                    style={styles.emptyActionText}
                  >
                    File a Claim
                  </Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.claimsCard}>
                {claims.map(
                  (claim, index) => {
                    const claimStatus =
                      getClaimStatus(
                        claim.status
                      );

                    const claimTitle =
                      claim.type
                        .replace(/_/g, " ")
                        .toLowerCase()
                        .replace(
                          /\b\w/g,
                          (letter) =>
                            letter.toUpperCase()
                        );

                    return (
                      <View
                        key={claim.id}
                        style={[
                          styles.claimRow,
                          index ===
                          claims.length - 1 &&
                          styles.claimRowLast,
                        ]}
                      >
                        <View
                          style={[
                            styles.claimIcon,
                            {
                              backgroundColor:
                                claimStatus.background,
                            },
                          ]}
                        >
                          <HugeiconsIcon
                            icon={File01Icon}
                            size={20}
                            color={
                              claimStatus.color
                            }
                          />
                        </View>

                        <View
                          style={
                            styles.claimMain
                          }
                        >
                          <Text
                            style={
                              styles.claimTitle
                            }
                            numberOfLines={1}
                          >
                            {claimTitle}
                          </Text>

                          <Text
                            style={
                              styles.claimDate
                            }
                          >
                            {new Date(
                              claim.created_at
                            ).toLocaleDateString(
                              "en-US",
                              {
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                              }
                            )}
                          </Text>

                          {(
                            claim.settled_minor ??
                            0
                          ) > 0 && (
                              <Text
                                style={
                                  styles.claimSettled
                                }
                              >
                                +
                                {formatETB(
                                  claim.settled_minor
                                )}
                              </Text>
                            )}
                        </View>

                        <View
                          style={
                            styles.claimRight
                          }
                        >
                          <View
                            style={[
                              styles.claimStatusBadge,
                              {
                                backgroundColor:
                                  claimStatus.background,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.claimStatusText,
                                {
                                  color:
                                    claimStatus.color,
                                },
                              ]}
                            >
                              {
                                claimStatus.label
                              }
                            </Text>
                          </View>

                          <HugeiconsIcon
                            icon={
                              ArrowRight01Icon
                            }
                            size={16}
                            color="#CBD5E1"
                            style={
                              styles.claimArrow
                            }
                          />
                        </View>
                      </View>
                    );
                  }
                )}
              </View>
            )}
          </View>
        )}

        {/* ================================================================== */}
        {/* MEMBERS                                                            */}
        {/* ================================================================== */}

        {activeTab === "members" && (
          <View style={styles.contentSection}>
            <View style={styles.sectionHeading}>
              <View>
                <Text style={styles.sectionTitle}>Enrolled Members</Text>
                <Text style={styles.sectionSubtitle}>
                  Members protected by this Iddir group
                </Text>
              </View>

              {isAgent && (
                <Pressable
                  style={styles.addMemberHeaderBtn}
                  onPress={() => setInviteModalVisible(true)}
                >
                  <HugeiconsIcon icon={Add01Icon} size={15} color="#FFFFFF" />
                  <Text style={styles.addMemberHeaderBtnText}>Add</Text>
                </Pressable>
              )}
            </View>

            {membersLoading ? (
              <View style={styles.claimLoadingCard}>
                <ActivityIndicator color={colors.primary} />
                <Text style={styles.claimLoadingText}>Loading members...</Text>
              </View>
            ) : (members || []).length === 0 ? (
              <View style={styles.emptyCard}>
                <View style={styles.emptyIcon}>
                  <HugeiconsIcon icon={UserGroupIcon} size={27} color="#64748B" />
                </View>
                <Text style={styles.emptyTitle}>No members yet</Text>
                <Text style={styles.emptyDescription}>
                  Invite members using the group code or add them directly.
                </Text>
                {(isAgent || isLeader) && (
                  <Pressable
                    style={styles.emptyAction}
                    onPress={() => setInviteModalVisible(true)}
                  >
                    <HugeiconsIcon icon={Add01Icon} size={17} color="#FFFFFF" />
                    <Text style={styles.emptyActionText}>Add Member</Text>
                  </Pressable>
                )}
              </View>
            ) : (
              <View style={styles.claimsCard}>
                {(Array.isArray(members) ? members : []).map((member, index) => {
                  const isMe = member.user_id === user?.userId;
                  return (
                    <View
                      key={member.user_id || index}
                      style={[
                        styles.claimRow,
                        index === (members?.length || 0) - 1 && styles.claimRowLast,
                      ]}
                    >
                      <View style={[styles.claimIcon, { backgroundColor: "#EFF6FF" }]}>
                        <HugeiconsIcon icon={UserGroupIcon} size={18} color="#173B8F" />
                      </View>

                      <View style={styles.claimMain}>
                        <Text style={styles.claimTitle} numberOfLines={1}>
                          {member.name || member.msisdn || `Member ${index + 1}`}
                          {isMe ? " (You)" : ""}
                        </Text>
                        <Text style={styles.claimDate}>
                          {member.msisdn || "Active Member"}
                        </Text>
                      </View>

                      {isLeader && !isMe && (
                        <Pressable
                          style={styles.removeBtn}
                          onPress={() => handleRemoveMember(member.user_id, member.name || member.msisdn || `Member ${index + 1}`)}
                        >
                          <Text style={styles.removeBtnText}>Remove</Text>
                        </Pressable>
                      )}
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        )}

        <View style={styles.bottomSpace} />
      </ScrollView>

      {/* ================================================================== */}
      {/* Add member modal                                                   */}
      {/* ================================================================== */}

      <Modal
        visible={inviteModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setInviteModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => !addMemberMutation.isPending && setInviteModalVisible(false)}
          />

          <View style={styles.modalContent}>
            <View style={styles.modalHandle} />

            <View style={styles.modalHeader}>
              <View style={styles.modalIcon}>
                <HugeiconsIcon icon={UserGroupIcon} size={22} color="#173B8F" />
              </View>

              <View style={styles.modalHeaderText}>
                <Text style={styles.modalTitle}>Add Member to Iddir</Text>
                <Text style={styles.modalSubtitle}>
                  Directly enroll a member into this insurance group.
                </Text>
              </View>
            </View>

            <PhoneInput
              label="PHONE NUMBER"
              value={invitePhone}
              onChangeText={setInvitePhone}
              autoFocus
            />

            <Text style={styles.inputHint}>
              The member will be instantly enrolled into this Iddir group.
            </Text>

            <View style={styles.modalActions}>
              <Pressable
                style={({ pressed }) => [
                  styles.modalCancelButton,
                  pressed && styles.actionPressed,
                ]}
                onPress={() => setInviteModalVisible(false)}
                disabled={addMemberMutation.isPending}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.modalInviteButton,
                  addMemberMutation.isPending && styles.modalInviteDisabled,
                  pressed && !addMemberMutation.isPending && styles.actionPressed,
                ]}
                onPress={handleAddMemberSubmit}
                disabled={addMemberMutation.isPending}
              >
                {addMemberMutation.isPending ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <>
                    <HugeiconsIcon icon={Add01Icon} size={18} color="#FFFFFF" />
                    <Text style={styles.modalInviteText}>Add Member</Text>
                  </>
                )}
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

/* ========================================================================== */
/* Styles                                                                     */
/* ========================================================================== */

const styles = StyleSheet.create({
  /* ------------------------------------------------------------------------ */
  /* Screen                                                                   */
  /* ------------------------------------------------------------------------ */

  screen: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },

  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 50,
  },

  /* ------------------------------------------------------------------------ */
  /* Header                                                                   */
  /* ------------------------------------------------------------------------ */

  header: {
    minHeight: 70,
    paddingHorizontal: 20,
    paddingVertical: 11,
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },

  headerButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#F7F8FA",
    alignItems: "center",
    justifyContent: "center",
  },

  headerTitleWrap: {
    flex: 1,
    alignItems: "center",
    paddingHorizontal: 12,
  },

  headerEyebrow: {
    fontSize: 8,
    fontWeight: "800",
    letterSpacing: 1.1,
    color: "#94A3B8",
    marginBottom: 2,
  },

  headerTitle: {
    maxWidth: 220,
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
    textAlign: "center",
  },

  headerPlaceholder: {
    width: 42,
  },

  /* ------------------------------------------------------------------------ */
  /* Hero                                                                     */
  /* ------------------------------------------------------------------------ */

  heroCard: {
    backgroundColor: "#F4F7FF",
    borderRadius: 26,
    padding: 17,
    borderWidth: 1,
    borderColor: "#E8EEFC",
    marginBottom: 17,
    overflow: "hidden",
  },

  heroTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },

  heroIdentity: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingRight: 9,
  },

  heroIcon: {
    width: 55,
    height: 55,
    borderRadius: 28,
    backgroundColor: "#FFFFFF",
    borderWidth: 4,
    borderColor: "#E7EEFF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 11,
  },

  heroNameWrap: {
    flex: 1,
  },

  heroName: {
    fontSize: 18,
    lineHeight: 22,
    fontWeight: "800",
    color: "#111827",
  },

  heroDescription: {
    fontSize: 10,
    lineHeight: 15,
    color: "#64748B",
    marginTop: 4,
  },

  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 7,
    paddingVertical: 5,
    marginTop: 2,
  },

  statusBadgeText: {
    fontSize: 9,
    fontWeight: "800",
    marginLeft: 4,
  },

  /* ------------------------------------------------------------------------ */
  /* Benefit                                                                  */
  /* ------------------------------------------------------------------------ */

  benefitHero: {
    backgroundColor: "#FFFFFF",
    borderRadius: 19,
    paddingHorizontal: 15,
    paddingVertical: 14,
    marginTop: 15,
    marginBottom: 12,
  },

  benefitHeroTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  benefitHeroLabel: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.8,
    color: "#94A3B8",
  },

  benefitHeroIcon: {
    width: 29,
    height: 29,
    borderRadius: 10,
    backgroundColor: "#EEF4FF",
    alignItems: "center",
    justifyContent: "center",
  },

  benefitHeroAmount: {
    fontSize: 27,
    lineHeight: 32,
    fontWeight: "800",
    color: "#111827",
    marginTop: 5,
    letterSpacing: -0.6,
  },

  benefitHeroSubtext: {
    fontSize: 10,
    color: "#94A3B8",
    marginTop: 3,
  },

  /* ------------------------------------------------------------------------ */
  /* Stats                                                                    */
  /* ------------------------------------------------------------------------ */

  statsGrid: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.72)",
    borderRadius: 17,
    paddingVertical: 11,
    marginBottom: 13,
  },

  statItem: {
    flex: 1,
    alignItems: "center",
    minWidth: 0,
  },

  statIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },

  blueStatIcon: {
    backgroundColor: "#EAF1FF",
  },

  goldStatIcon: {
    backgroundColor: "#FFF4DE",
  },

  greenStatIcon: {
    backgroundColor: "#E8F8F0",
  },

  statLabel: {
    fontSize: 8,
    color: "#94A3B8",
    marginBottom: 2,
  },

  statValue: {
    maxWidth: 88,
    fontSize: 11,
    fontWeight: "700",
    color: "#1E293B",
    textAlign: "center",
  },

  heroHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    zIndex: 1,
  },

  heroMetricsGrid: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 12,
    marginTop: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    justifyContent: "space-between",
  },

  heroMetricItem: {
    flex: 1,
    alignItems: "center",
  },

  heroMetricLabel: {
    fontSize: 8,
    fontWeight: "800",
    letterSpacing: 0.5,
    color: "#64748B",
    marginBottom: 2,
  },

  heroMetricValue: {
    fontSize: 13,
    fontWeight: "800",
    color: "#0F172A",
  },

  heroMetricDivider: {
    width: 1,
    height: 24,
    backgroundColor: "#E2E8F0",
  },

  /* ------------------------------------------------------------------------ */
  /* Actions                                                                  */
  /* ------------------------------------------------------------------------ */

  actionsRow: {
    flexDirection: "row",
    gap: 8,
  },

  primaryAction: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    backgroundColor: "#173B8F",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },

  secondaryAction: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#D9E2F2",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },

  primaryActionText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#FFFFFF",
  },

  secondaryActionText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#173B8F",
  },

  actionPressed: {
    opacity: 0.78,
    transform: [{ scale: 0.985 }],
  },

  actionDisabled: {
    opacity: 0.65,
  },

  /* ------------------------------------------------------------------------ */
  /* Tabs                                                                     */
  /* ------------------------------------------------------------------------ */

  tabsWrapper: {
    flexDirection: "row",
    backgroundColor: "#F1F5F9",
    borderRadius: 15,
    padding: 4,
    marginBottom: 20,
  },

  tab: {
    flex: 1,
    minHeight: 42,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },

  tabActive: {
    backgroundColor: "#FFFFFF",
    ...shadow.sm,
  },

  tabText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#64748B",
  },

  tabTextActive: {
    color: "#173B8F",
    fontWeight: "700",
  },

  tabCount: {
    minWidth: 19,
    height: 19,
    borderRadius: 10,
    paddingHorizontal: 5,
    backgroundColor: "#E2E8F0",
    alignItems: "center",
    justifyContent: "center",
  },

  tabCountActive: {
    backgroundColor: "#EAF1FF",
  },

  tabCountText: {
    fontSize: 8,
    fontWeight: "800",
    color: "#64748B",
  },

  tabCountTextActive: {
    color: "#173B8F",
  },

  /* ------------------------------------------------------------------------ */
  /* Content                                                                  */
  /* ------------------------------------------------------------------------ */

  contentSection: {
    gap: 0,
  },

  sectionBlock: {
    marginBottom: 19,
  },

  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },

  sectionTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: "#1E293B",
  },

  sectionSubtitle: {
    fontSize: 10,
    color: "#94A3B8",
    marginTop: 3,
  },

  sectionHeadingIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: "#EEF4FF",
    alignItems: "center",
    justifyContent: "center",
  },

  greenSectionIcon: {
    backgroundColor: "#ECFDF5",
  },

  /* ------------------------------------------------------------------------ */
  /* Coverage                                                                */
  /* ------------------------------------------------------------------------ */

  coverageCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 19,
    borderWidth: 1,
    borderColor: "#E8EDF3",
    padding: 14,
    marginBottom: 21,
  },

  coverageStatusIcon: {
    width: 48,
    height: 48,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },

  coverageCopy: {
    flex: 1,
  },

  coverageTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: "#1E293B",
  },

  coverageDescription: {
    fontSize: 10,
    lineHeight: 15,
    color: "#64748B",
    marginTop: 3,
  },

  /* ------------------------------------------------------------------------ */
  /* Rules                                                                    */
  /* ------------------------------------------------------------------------ */

  rulesCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 19,
    borderWidth: 1,
    borderColor: "#E8EDF3",
    paddingHorizontal: 15,
    overflow: "hidden",
  },

  ruleRow: {
    minHeight: 65,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
  },

  ruleLabelWrap: {
    flex: 1,
    paddingRight: 12,
  },

  ruleLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#334155",
  },

  ruleDescription: {
    fontSize: 9,
    color: "#94A3B8",
    marginTop: 3,
  },

  ruleValue: {
    fontSize: 12,
    fontWeight: "700",
    color: "#111827",
    textAlign: "right",
  },

  benefitRuleValue: {
    color: "#047857",
  },

  ruleDivider: {
    height: 1,
    backgroundColor: "#F1F5F9",
  },

  requirementBadge: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
  },

  requirementText: {
    fontSize: 9,
    fontWeight: "700",
    color: "#047857",
  },

  /* ------------------------------------------------------------------------ */
  /* Claims                                                                   */
  /* ------------------------------------------------------------------------ */

  claimsCountBadge: {
    minWidth: 29,
    height: 29,
    borderRadius: 10,
    backgroundColor: "#EEF4FF",
    alignItems: "center",
    justifyContent: "center",
  },

  claimsCountText: {
    fontSize: 11,
    fontWeight: "800",
    color: "#173B8F",
  },

  claimLoadingCard: {
    minHeight: 150,
    backgroundColor: "#F8FAFC",
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },

  claimLoadingText: {
    fontSize: 11,
    color: "#94A3B8",
    marginTop: 9,
  },

  claimsCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#E8EDF3",
    paddingHorizontal: 14,
    overflow: "hidden",
  },

  claimRow: {
    minHeight: 82,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },

  claimRowLast: {
    borderBottomWidth: 0,
  },

  claimIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 11,
  },

  claimMain: {
    flex: 1,
    minWidth: 0,
  },

  claimTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: "#1E293B",
  },

  claimDate: {
    fontSize: 9,
    color: "#94A3B8",
    marginTop: 4,
  },

  claimSettled: {
    fontSize: 9,
    fontWeight: "700",
    color: "#059669",
    marginTop: 4,
  },

  claimRight: {
    alignItems: "flex-end",
    marginLeft: 8,
  },

  claimStatusBadge: {
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 5,
  },

  claimStatusText: {
    fontSize: 8,
    fontWeight: "800",
  },

  claimArrow: {
    marginTop: 7,
  },

  /* ------------------------------------------------------------------------ */
  /* Empty state                                                              */
  /* ------------------------------------------------------------------------ */

  emptyCard: {
    backgroundColor: "#F8FAFC",
    borderRadius: 21,
    borderWidth: 1,
    borderColor: "#E8EDF3",
    alignItems: "center",
    paddingHorizontal: 25,
    paddingVertical: 29,
  },

  emptyIcon: {
    width: 57,
    height: 57,
    borderRadius: 19,
    backgroundColor: "#EAF1FF",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 13,
  },

  emptyTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#1E293B",
  },

  emptyDescription: {
    maxWidth: 270,
    fontSize: 10,
    lineHeight: 16,
    color: "#64748B",
    textAlign: "center",
    marginTop: 5,
  },

  emptyAction: {
    height: 42,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: "#173B8F",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 17,
  },

  emptyActionText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#FFFFFF",
  },

  /* ------------------------------------------------------------------------ */
  /* File claim screen                                                        */
  /* ------------------------------------------------------------------------ */

  claimFormContent: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 50,
  },

  claimIntro: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F4F7FF",
    borderRadius: 21,
    padding: 15,
    marginBottom: 17,
    borderWidth: 1,
    borderColor: "#E8EEFC",
  },

  claimIntroIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 11,
  },

  claimIntroText: {
    flex: 1,
  },

  claimIntroTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: "#1E293B",
  },

  claimIntroDescription: {
    fontSize: 10,
    lineHeight: 15,
    color: "#64748B",
    marginTop: 3,
  },

  formCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 21,
    borderWidth: 1,
    borderColor: "#E8EDF3",
    padding: 16,
    ...shadow.sm,
  },

  agentCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    padding: 12,
    marginTop: 10,
    marginBottom: 14,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 5,
    elevation: 2,
  },

  agentCardHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },

  agentBadgeContainer: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: "#EFF6FF",
    borderWidth: 1,
    borderColor: "#DBEAFE",
  },

  agentBadgeText: {
    fontSize: 8,
    fontWeight: "800",
    letterSpacing: 0.7,
    color: "#173B8F",
  },

  agentSubHeader: {
    fontSize: 11,
    fontWeight: "700",
    color: "#64748B",
  },

  agentCompactMetricsRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8FAFC",
    borderRadius: 12,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: "#F1F5F9",
    justifyContent: "space-between",
  },

  agentCompactMetric: {
    flex: 1,
    alignItems: "center",
  },

  agentMetricLabel: {
    fontSize: 8,
    fontWeight: "800",
    letterSpacing: 0.5,
    color: "#64748B",
    marginBottom: 2,
  },

  agentMetricValue: {
    fontSize: 13,
    fontWeight: "800",
    color: "#0F172A",
  },

  agentMetricDivider: {
    width: 1,
    height: 20,
    backgroundColor: "#E2E8F0",
  },

  agentActionRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 10,
  },

  agentPrimaryAction: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    backgroundColor: "#173B8F",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },

  agentPrimaryActionText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#FFFFFF",
  },

  agentSecondaryAction: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    backgroundColor: "#F1F5F9",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },

  agentSecondaryActionText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#173B8F",
  },

  addMemberHeaderBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#173B8F",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    gap: 4,
  },

  addMemberHeaderBtnText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#FFFFFF",
  },

  removeBtn: {
    backgroundColor: "#FEF2F2",
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#FECACA",
  },

  removeBtnText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#DC2626",
  },

  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
  },

  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(15, 23, 42, 0.4)",
  },

  modalContent: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: Platform.OS === "ios" ? 40 : 24,
  },

  modalHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#E2E8F0",
    alignSelf: "center",
    marginBottom: 16,
  },

  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 16,
  },

  modalIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "#EFF6FF",
    alignItems: "center",
    justifyContent: "center",
  },

  modalHeaderText: {
    flex: 1,
  },

  modalTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0F172A",
  },

  modalSubtitle: {
    fontSize: 11,
    color: "#64748B",
    marginTop: 2,
  },

  inputHint: {
    fontSize: 10,
    color: "#94A3B8",
    marginTop: 4,
    marginBottom: 16,
  },

  modalActions: {
    flexDirection: "row",
    gap: 10,
  },

  modalCancelButton: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },

  modalCancelText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#64748B",
  },

  modalInviteButton: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: "#173B8F",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },

  modalInviteDisabled: {
    opacity: 0.6,
  },

  modalInviteText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#FFFFFF",
  },

  /* ------------------------------------------------------------------------ */
  /* Bottom                                                                    */
  /* ------------------------------------------------------------------------ */

  bottomSpace: {
    height: 20,
  },
});