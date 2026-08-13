import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "../../api/client";
import { generateCaptureKey } from "../../sync/idempotency";
import { FileClaimForm } from "./FileClaimForm";
import { HugeiconsIcon } from "@hugeicons/react-native";
import {
  ArrowLeft01Icon,
  ArrowRight01Icon,
  Calendar03Icon,
  CheckmarkCircle02Icon,
  Coins01Icon,
  File01Icon,
  Notification01Icon,
  Shield01Icon,
  UserGroupIcon,
  Wallet02Icon,
  Alert01Icon,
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

type DetailTab = "overview" | "claims";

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
                  size={28}
                  color="#173B8F"
                />
              </View>

              <View style={styles.heroNameWrap}>
                <Text
                  style={styles.heroName}
                  numberOfLines={2}
                >
                  {group.name}
                </Text>

                <Text
                  style={styles.heroDescription}
                  numberOfLines={2}
                >
                  {group.description ||
                    "Community protection group"}
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.statusBadge,
                {
                  backgroundColor:
                    status.background,
                  borderColor: status.border,
                },
              ]}
            >
              <HugeiconsIcon
                icon={StatusIcon}
                size={13}
                color={status.color}
              />

              <Text
                style={[
                  styles.statusBadgeText,
                  { color: status.color },
                ]}
              >
                {status.shortLabel}
              </Text>
            </View>
          </View>

          {/* -------------------------------------------------------------- */}
          {/* Primary benefit                                                 */}
          {/* -------------------------------------------------------------- */}

          <View style={styles.benefitHero}>
            <View style={styles.benefitHeroTop}>
              <Text style={styles.benefitHeroLabel}>
                MAXIMUM BENEFIT PAYOUT
              </Text>

              <View style={styles.benefitHeroIcon}>
                <HugeiconsIcon
                  icon={Shield01Icon}
                  size={17}
                  color="#173B8F"
                />
              </View>
            </View>

            <Text style={styles.benefitHeroAmount}>
              {formatETB(
                group.benefit_minor
              )}
            </Text>

            <Text style={styles.benefitHeroSubtext}>
              Available when your coverage is
              active
            </Text>
          </View>

          {/* -------------------------------------------------------------- */}
          {/* Group stats                                                     */}
          {/* -------------------------------------------------------------- */}

          <View style={styles.statsGrid}>
            <View style={styles.statItem}>
              <View
                style={[
                  styles.statIcon,
                  styles.blueStatIcon,
                ]}
              >
                <HugeiconsIcon
                  icon={UserGroupIcon}
                  size={17}
                  color="#173B8F"
                />
              </View>

              <Text style={styles.statLabel}>
                Members
              </Text>

              <Text style={styles.statValue}>
                {group.total_members || 1}
              </Text>
            </View>

            <View style={styles.statDivider} />

            <View style={styles.statItem}>
              <View
                style={[
                  styles.statIcon,
                  styles.goldStatIcon,
                ]}
              >
                <HugeiconsIcon
                  icon={Coins01Icon}
                  size={17}
                  color="#C88700"
                />
              </View>

              <Text style={styles.statLabel}>
                Contribution
              </Text>

              <Text style={styles.statValue}>
                {formatETB(
                  group.premium_minor
                )}
              </Text>
            </View>

            <View style={styles.statDivider} />

            <View style={styles.statItem}>
              <View
                style={[
                  styles.statIcon,
                  styles.greenStatIcon,
                ]}
              >
                <HugeiconsIcon
                  icon={Calendar03Icon}
                  size={17}
                  color="#059669"
                />
              </View>

              <Text style={styles.statLabel}>
                Frequency
              </Text>

              <Text style={styles.statValue}>
                {formatFrequency(
                  group.frequency
                )}
              </Text>
            </View>
          </View>

          {/* -------------------------------------------------------------- */}
          {/* Actions                                                         */}
          {/* -------------------------------------------------------------- */}

          <View style={styles.actionsRow}>
            <Pressable
              style={({ pressed }) => [
                styles.primaryAction,
                payingPremium &&
                styles.actionDisabled,
                pressed &&
                !payingPremium &&
                styles.actionPressed,
              ]}
              onPress={handlePayPremium}
              disabled={payingPremium}
            >
              {payingPremium ? (
                <ActivityIndicator
                  color="#FFFFFF"
                  size="small"
                />
              ) : (
                <>
                  <HugeiconsIcon
                    icon={Wallet02Icon}
                    size={19}
                    color="#FFFFFF"
                  />

                  <Text
                    style={styles.primaryActionText}
                  >
                    Pay Premium
                  </Text>
                </>
              )}
            </Pressable>

            <Pressable
              style={({ pressed }) => [
                styles.secondaryAction,
                pressed &&
                styles.actionPressed,
              ]}
              onPress={() =>
                setFilingClaim(true)
              }
            >
              <HugeiconsIcon
                icon={File01Icon}
                size={19}
                color={colors.primary}
              />

              <Text
                style={
                  styles.secondaryActionText
                }
              >
                File Claim
              </Text>
            </Pressable>
          </View>
        </View>

        {/* ---------------------------------------------------------------- */}
        {/* Tabs                                                             */}
        {/* ---------------------------------------------------------------- */}

        <View style={styles.tabsWrapper}>
          <Pressable
            style={[
              styles.tab,
              activeTab === "overview" &&
              styles.tabActive,
            ]}
            onPress={() =>
              setActiveTab("overview")
            }
          >
            <HugeiconsIcon
              icon={Shield01Icon}
              size={16}
              color={
                activeTab === "overview"
                  ? colors.primary
                  : "#94A3B8"
              }
            />

            <Text
              style={[
                styles.tabText,
                activeTab === "overview" &&
                styles.tabTextActive,
              ]}
            >
              Overview
            </Text>
          </Pressable>

          <Pressable
            style={[
              styles.tab,
              activeTab === "claims" &&
              styles.tabActive,
            ]}
            onPress={() =>
              setActiveTab("claims")
            }
          >
            <HugeiconsIcon
              icon={File01Icon}
              size={16}
              color={
                activeTab === "claims"
                  ? colors.primary
                  : "#94A3B8"
              }
            />

            <Text
              style={[
                styles.tabText,
                activeTab === "claims" &&
                styles.tabTextActive,
              ]}
            >
              Claims
            </Text>

            {claims.length > 0 && (
              <View
                style={[
                  styles.tabCount,
                  activeTab === "claims" &&
                  styles.tabCountActive,
                ]}
              >
                <Text
                  style={[
                    styles.tabCountText,
                    activeTab === "claims" &&
                    styles.tabCountTextActive,
                  ]}
                >
                  {claims.length}
                </Text>
              </View>
            )}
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

        <View style={styles.bottomSpace} />
      </ScrollView>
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

  statDivider: {
    width: 1,
    height: 35,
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

  /* ------------------------------------------------------------------------ */
  /* Bottom                                                                    */
  /* ------------------------------------------------------------------------ */

  bottomSpace: {
    height: 20,
  },
});