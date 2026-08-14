import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@mesob/api/client";
import { Svg, Path } from "react-native-svg";
import { HugeiconsIcon } from "@hugeicons/react-native";
import {
  CheckmarkCircle02Icon,
  Wallet01Icon,
  Time02Icon,
  Alert01Icon,
  Home01Icon,
} from "@hugeicons/core-free-icons";
import { colors, spacing, radius } from "../../../../../src/theme/tokens";

interface EligibilityResponse {
  data: {
    eligible: boolean;
    tier: string;
    score: number;
    ceiling_minor: number;
    factors: {
      feature: string;
      impact: number;
    }[];
  };
}

interface Loan {
  loan_id: string;
  status: string;
  outstanding_minor: number;
  due_date: string;
  purpose: string;
  repaid_at: string;
}

interface FactorDetails {
  max: number;
  icon: typeof Home01Icon;
  color: string;
  background: string;
  description: string;
  improvement?: string;
}

interface DashboardProps {
  onApply: () => void;
  onViewHistory: () => void;
  onRepay: (id: string, outstandingMinor: number) => void;
}

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

const formatETB = (minor: number) => {
  const amount = minor / 100;

  return `ETB ${amount.toLocaleString("en-US", {
    maximumFractionDigits: 0,
  })}`;
};

const formatDate = (date?: string) => {
  if (!date) return "—";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) {
    return "—";
  }

  return parsed.toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const getScoreStatus = (score: number) => {
  if (score >= 800) {
    return {
      label: "Excellent",
      description: "You have strong borrowing power",
      color: "#15803D",
      background: "#DCFCE7",
    };
  }

  if (score >= 700) {
    return {
      label: "Very Good",
      description: "Your credit profile is strong",
      color: "#16A34A",
      background: "#DCFCE7",
    };
  }

  if (score >= 600) {
    return {
      label: "Good",
      description: "You're building a healthy credit profile",
      color: "#16803C",
      background: "#E8F7EE",
    };
  }

  if (score >= 500) {
    return {
      label: "Fair",
      description: "A little more activity can improve your score",
      color: "#B45309",
      background: "#FEF3C7",
    };
  }

  return {
    label: "Needs Work",
    description: "Keep transacting to build your credit",
    color: "#B91C1C",
    background: "#FEE2E2",
  };
};

const getFactorDetails = (feature: string): FactorDetails => {
  const f = feature.toLowerCase();

  if (f.includes("iqub") || f.includes("punctuality")) {
    return {
      max: 200,
      icon: Home01Icon,
      color: "#2563EB",
      background: "#EFF6FF",
      description: "How consistently you contribute on time.",
      improvement: "Keep making your Iqub contributions on schedule.",
    };
  }

  if (f.includes("tenure")) {
    return {
      max: 100,
      icon: Time02Icon,
      color: "#4F46E5",
      background: "#EEF2FF",
      description: "How long you've maintained your account.",
      improvement: "Continue using your account regularly.",
    };
  }

  if (f.includes("saving") || f.includes("velocity")) {
    return {
      max: 150,
      icon: Wallet01Icon,
      color: "#7C3AED",
      background: "#F5F3FF",
      description: "Your consistency and momentum when saving.",
      improvement: "Save regularly, even with smaller amounts.",
    };
  }

  if (f.includes("repaid")) {
    return {
      max: 200,
      icon: CheckmarkCircle02Icon,
      color: "#16A34A",
      background: "#ECFDF3",
      description: "Your history of successfully repaying loans.",
      improvement: "Continue repaying loans on or before their due date.",
    };
  }

  if (f.includes("default")) {
    return {
      max: 300,
      icon: Alert01Icon,
      color: "#DC2626",
      background: "#FEF2F2",
      description: "Whether previous obligations were missed.",
      improvement: "Avoid missed payments and overdue balances.",
    };
  }

  return {
    max: 100,
    icon: CheckmarkCircle02Icon,
    color: "#16A34A",
    background: "#ECFDF3",
    description: "A factor contributing to your credit profile.",
    improvement: "Continue maintaining consistent account activity.",
  };
};

/* -------------------------------------------------------------------------- */
/* Score Gauge                                                                */
/* -------------------------------------------------------------------------- */

const ScoreGauge = ({
  score,
  color,
}: {
  score: number;
  color: string;
}) => {
  const MAX_SCORE = 1000;
  const radiusValue = 64;
  const strokeWidth = 14;

  const centerX = 90;
  const centerY = 82;

  const arcLength = Math.PI * radiusValue;
  const progress = Math.min(Math.max(score / MAX_SCORE, 0), 1);
  const dashOffset = arcLength * (1 - progress);

  return (
    <View style={styles.gaugeWrapper}>
      <Svg
        width={180}
        height={96}
        viewBox="0 0 180 96"
      >
        <Path
          d={`M ${centerX - radiusValue} ${centerY}
              A ${radiusValue} ${radiusValue} 0 0 1
              ${centerX + radiusValue} ${centerY}`}
          fill="none"
          stroke="#E8EDF4"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
        />

        <Path
          d={`M ${centerX - radiusValue} ${centerY}
              A ${radiusValue} ${radiusValue} 0 0 1
              ${centerX + radiusValue} ${centerY}`}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={`${arcLength} ${arcLength}`}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
        />
      </Svg>

      <View style={styles.gaugeValue}>
        <Text style={styles.gaugeScore}>{score}</Text>
        <Text style={styles.gaugeMaximum}>/ 1000</Text>
      </View>
    </View>
  );
};

/* -------------------------------------------------------------------------- */
/* Main Dashboard                                                             */
/* -------------------------------------------------------------------------- */

export function Dashboard({
  onApply,
  onViewHistory,
  onRepay,
  onViewLoanDetails,
}: DashboardProps) {
  const [expandedFactors, setExpandedFactors] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const {
    data: eligibilityData,
    isLoading: eligibilityLoading,
    isError: eligibilityError,
    error: eligibilityErrorData,
    refetch: refetchEligibility,
  } = useQuery({
    queryKey: ["loan-eligibility"],
    queryFn: () =>
      apiFetch<EligibilityResponse>("/loans/eligibility"),
    retry: false,
  });

  const {
    data: loansData,
    isLoading: loansLoading,
    refetch: refetchLoans,
  } = useQuery({
    queryKey: ["loans"],
    queryFn: () =>
      apiFetch<{ data: Loan[] }>("/loans"),
  });

  const info = eligibilityData?.data;
  const loans = loansData?.data ?? [];

  const isLoading = eligibilityLoading || loansLoading;

  const score = info?.score ?? 0;

  const scoreStatus = useMemo(
    () => getScoreStatus(score),
    [score]
  );

  const activeLoan = useMemo(() => {
    return loans.find(
      (loan) =>
        loan.status?.toUpperCase() === "ACTIVE" ||
        loan.status?.toUpperCase() === "OVERDUE"
    );
  }, [loans]);

  const hasOverdueLoan = activeLoan?.status?.toUpperCase() === "OVERDUE";

  const loanLimitMinor = info?.ceiling_minor ?? 0;

  const eligibilityErrorMessage =
    eligibilityError && eligibilityErrorData
      ? (eligibilityErrorData as Error)?.message
      : null;

  const hasHistoryError =
    eligibilityErrorMessage
      ?.toLowerCase()
      .includes("history") ?? false;

  const canApply =
    !eligibilityError &&
    !!info &&
    info.eligible &&
    !activeLoan;

  const toggleFactors = () => {
    setExpandedFactors((current) => !current);
  };

  const refresh = async () => {
    setIsRefreshing(true);
    try {
      await Promise.all([
        refetchEligibility(),
        refetchLoans(),
      ]);
    } finally {
      setIsRefreshing(false);
    }
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <View style={styles.loadingCard}>
          <ActivityIndicator
            size="large"
            color="#1D4ED8"
          />

          <Text style={styles.loadingTitle}>
            Loading your credit profile
          </Text>

          <Text style={styles.loadingSubtitle}>
            We're checking your latest credit information.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          onRefresh={refresh}
          tintColor="#1D4ED8"
        />
      }
    >

      {/* ------------------------------------------------------------------ */}
      {/* Error / no-history state                                            */}
      {/* ------------------------------------------------------------------ */}



      {/* ------------------------------------------------------------------ */}
      {/* Credit Overview                                                     */}
      {/* ------------------------------------------------------------------ */}

      <View style={styles.sectionHeader}>
        <View>
          <Text style={styles.sectionTitle}>
            Your Credit Overview
          </Text>

          <Text style={styles.sectionSubtitle}>
            Your current borrowing profile
          </Text>
        </View>
      </View>
      {eligibilityError && (
        <View style={styles.warningCard}>
          <View style={styles.warningIcon}>
            <HugeiconsIcon
              icon={Alert01Icon}
              size={20}
              color="#B45309"
            />
          </View>

          <View style={styles.warningContent}>
            <Text style={styles.warningTitle}>
              {hasHistoryError
                ? "Your credit history is still building"
                : "Credit information unavailable"}
            </Text>

            <Text style={styles.warningText}>
              {hasHistoryError
                ? "Keep using your account and making regular savings or Iqub contributions to build your credit profile."
                : "We couldn't retrieve your latest credit information. Pull down to try again."}
            </Text>
          </View>
        </View>
      )}
      <View style={styles.overviewGrid}>
        {/* Score */}
        <View style={[styles.card, styles.scoreCard]}>
          <Text style={styles.cardLabel}>
            Credit Score
          </Text>

          <ScoreGauge
            score={score}
            color={
              eligibilityError
                ? "#94A3B8"
                : scoreStatus.color
            }
          />

          <View
            style={[
              styles.statusPill,
              {
                backgroundColor: eligibilityError
                  ? "#F1F5F9"
                  : scoreStatus.background,
              },
            ]}
          >
            <View
              style={[
                styles.statusDot,
                {
                  backgroundColor: eligibilityError
                    ? "#94A3B8"
                    : scoreStatus.color,
                },
              ]}
            />

            <Text
              style={[
                styles.statusPillText,
                {
                  color: eligibilityError
                    ? "#64748B"
                    : scoreStatus.color,
                },
              ]}
            >
              {eligibilityError
                ? "No Data"
                : scoreStatus.label}
            </Text>
          </View>
        </View>

        {/* Tier */}
        <View style={[styles.card, styles.tierCard]}>
          <View style={styles.tierTopRow}>
            <Text style={styles.cardLabel}>
              Credit Tier
            </Text>

            <View style={styles.tierIcon}>
              <HugeiconsIcon
                icon={CheckmarkCircle02Icon}
                size={19}
                color="#16A34A"
              />
            </View>
          </View>

          <Text style={styles.tierLetter}>
            {info?.tier || "—"}
          </Text>

          <Text style={styles.tierStatus}>
            {eligibilityError
              ? "Building history"
              : scoreStatus.label}
          </Text>

          <Text style={styles.tierDescription}>
            {eligibilityError
              ? "Keep using your account to establish a credit profile."
              : scoreStatus.description}
          </Text>
        </View>
      </View>

      {/* ------------------------------------------------------------------ */}
      {/* Borrowing Power                                                     */}
      {/* ------------------------------------------------------------------ */}

      <View style={[styles.card, styles.borrowingCard]}>
        <View style={styles.borrowingHeader}>
          <View>
            <Text style={styles.cardLabel}>
              Your Borrowing Power
            </Text>

            <Text style={styles.borrowingAmount}>
              {formatETB(loanLimitMinor)}
            </Text>
          </View>

          <View style={styles.walletIconContainer}>
            <HugeiconsIcon
              icon={Wallet01Icon}
              size={23}
              color="#1D4ED8"
            />
          </View>
        </View>

        <Text style={styles.borrowingDescription}>
          {eligibilityError
            ? "Continue transacting to unlock your borrowing limit."
            : info?.eligible
              ? "This is the maximum amount currently available to you."
              : "Keep building your credit profile to increase your borrowing power."}
        </Text>

        <View style={styles.limitTrack}>
          <View
            style={[
              styles.limitProgress,
              {
                width: `${Math.min(
                  Math.max((score / 1000) * 100, 0),
                  100
                )}%`,
              },
            ]}
          />
        </View>

        <View style={styles.limitScale}>
          <Text style={styles.limitScaleText}>
            Credit building
          </Text>

          <Text style={styles.limitScaleText}>
            {score}/1000
          </Text>
        </View>
      </View>

      {/* ------------------------------------------------------------------ */}
      {/* Active Loan                                                         */}
      {/* ------------------------------------------------------------------ */}

      {activeLoan && (
        <Pressable
          style={({ pressed }) => [
            styles.activeLoanCard,
            hasOverdueLoan && styles.overdueLoanCard,
            pressed && { opacity: 0.95, transform: [{ scale: 0.995 }] },
          ]}
          onPress={() => onViewLoanDetails?.(activeLoan.loan_id)}
        >
          <View style={styles.activeLoanHeader}>
            <View style={styles.activeLoanTitleRow}>
              <View
                style={[
                  styles.loanStatusIcon,
                  hasOverdueLoan &&
                  styles.overdueLoanIcon,
                ]}
              >
                <HugeiconsIcon
                  icon={
                    hasOverdueLoan
                      ? Alert01Icon
                      : Wallet01Icon
                  }
                  size={20}
                  color={
                    hasOverdueLoan
                      ? "#DC2626"
                      : "#2563EB"
                  }
                />
              </View>

              <View>
                <Text style={styles.activeLoanEyebrow}>
                  {hasOverdueLoan
                    ? "PAYMENT REQUIRED"
                    : "CURRENT LOAN"}
                </Text>

                <Text style={styles.activeLoanPurpose}>
                  {activeLoan.purpose || "Personal Loan"}
                </Text>
              </View>
            </View>

            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <View
                style={[
                  styles.loanBadge,
                  hasOverdueLoan &&
                  styles.overdueBadge,
                ]}
              >
                <Text
                  style={[
                    styles.loanBadgeText,
                    hasOverdueLoan &&
                    styles.overdueBadgeText,
                  ]}
                >
                  {hasOverdueLoan
                    ? "OVERDUE"
                    : "ACTIVE"}
                </Text>
              </View>
              <Text style={{ fontSize: 13, fontWeight: "600", color: "#2563EB" }}>
                Details →
              </Text>
            </View>
          </View>

          <View style={styles.loanBalanceSection}>
            <Text style={styles.loanBalanceLabel}>
              Outstanding balance
            </Text>

            <Text style={styles.loanBalance}>
              {formatETB(activeLoan.outstanding_minor)}
            </Text>

            <Text
              style={[
                styles.loanDue,
                hasOverdueLoan &&
                styles.overdueDueText,
              ]}
            >
              {hasOverdueLoan
                ? `Payment was due ${formatDate(
                  activeLoan.due_date
                )}`
                : `Due ${formatDate(
                  activeLoan.due_date
                )}`}
            </Text>
          </View>

          <Pressable
            style={({ pressed }) => [
              styles.primaryButton,
              hasOverdueLoan &&
              styles.dangerButton,
              pressed && styles.buttonPressed,
            ]}
            onPress={() =>
              onRepay(
                activeLoan.loan_id,
                activeLoan.outstanding_minor
              )
            }
          >
            <Text style={styles.primaryButtonText}>
              {hasOverdueLoan
                ? "Repay Overdue Loan"
                : "Repay Loan"}
            </Text>
          </Pressable>
        </Pressable>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* Score Factors                                                       */}
      {/* ------------------------------------------------------------------ */}

      <View style={styles.factorsCard}>
        <View style={styles.factorsHeader}>
          <View style={styles.factorsHeaderText}>
            <Text style={styles.factorsTitle}>
              What affects your score?
            </Text>

            <Text style={styles.factorsSubtitle}>
              {eligibilityError
                ? "Build your financial history to unlock more insight."
                : `Your score is ${score} out of 1000.`}
            </Text>
          </View>

          {!eligibilityError &&
            !!info?.factors?.length && (
              <Pressable
                onPress={toggleFactors}
                hitSlop={10}
              >
                <Text style={styles.detailsButton}>
                  {expandedFactors
                    ? "Hide"
                    : "Details"}
                </Text>
              </Pressable>
            )}
        </View>

        {eligibilityError ? (
          <View style={styles.emptyFactors}>
            <View style={styles.emptyFactorsIcon}>
              <HugeiconsIcon
                icon={Alert01Icon}
                size={22}
                color="#B45309"
              />
            </View>

            <View style={styles.emptyFactorsContent}>
              <Text style={styles.emptyFactorsTitle}>
                {hasHistoryError
                  ? "Not enough history yet"
                  : "Unable to calculate factors"}
              </Text>

              <Text style={styles.emptyFactorsText}>
                {hasHistoryError
                  ? "Your credit score will become more detailed as you continue saving, transacting and repaying loans."
                  : "Try refreshing the page to retrieve your latest credit information."}
              </Text>
            </View>
          </View>
        ) : info?.factors?.length ? (
          <View>
            {info.factors.map((factor, index) => {
              const details = getFactorDetails(
                factor.feature
              );

              const isNegative = factor.impact < 0;

              const progress =
                Math.min(
                  Math.abs(factor.impact) /
                  Math.abs(details.max),
                  1
                ) * 100;

              return (
                <View
                  key={`${factor.feature}-${index}`}
                  style={[
                    styles.factorItem,
                    index ===
                    info.factors.length - 1 &&
                    !expandedFactors &&
                    styles.lastFactorItem,
                  ]}
                >
                  <View style={styles.factorTopRow}>
                    <View style={styles.factorIdentity}>
                      <View
                        style={[
                          styles.factorIcon,
                          {
                            backgroundColor:
                              details.background,
                          },
                        ]}
                      >
                        <HugeiconsIcon
                          icon={details.icon}
                          size={19}
                          color={details.color}
                        />
                      </View>

                      <View
                        style={styles.factorNameContainer}
                      >
                        <Text
                          style={styles.factorName}
                          numberOfLines={1}
                        >
                          {factor.feature}
                        </Text>

                        {expandedFactors && (
                          <Text
                            style={styles.factorDescription}
                          >
                            {details.description}
                          </Text>
                        )}
                      </View>
                    </View>

                    <View style={styles.factorScore}>
                      <Text
                        style={[
                          styles.factorImpact,
                          {
                            color: isNegative
                              ? "#DC2626"
                              : details.color,
                          },
                        ]}
                      >
                        {factor.impact > 0
                          ? "+"
                          : ""}
                        {factor.impact}
                      </Text>

                      <Text style={styles.factorMax}>
                        / {details.max}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.factorProgressTrack}>
                    <View
                      style={[
                        styles.factorProgress,
                        {
                          width: `${progress}%`,
                          backgroundColor:
                            isNegative
                              ? "#DC2626"
                              : details.color,
                        },
                      ]}
                    />
                  </View>

                  {expandedFactors &&
                    details.improvement && (
                      <View
                        style={
                          styles.factorImprovement
                        }
                      >
                        <Text
                          style={
                            styles.factorImprovementText
                          }
                        >
                          {isNegative
                            ? "How to improve: "
                            : "Keep it up: "}
                          {details.improvement}
                        </Text>
                      </View>
                    )}
                </View>
              );
            })}
          </View>
        ) : (
          <View style={styles.noFactors}>
            <Text style={styles.noFactorsText}>
              No score factors are available yet.
            </Text>
          </View>
        )}
      </View>

      {/* ------------------------------------------------------------------ */}
      {/* Actions                                                             */}
      {/* ------------------------------------------------------------------ */}

      {!activeLoan && (
        <View style={styles.actions}>
          <Pressable
            style={({ pressed }) => [
              styles.primaryButton,
              !canApply &&
              styles.disabledButton,
              pressed &&
              canApply &&
              styles.buttonPressed,
            ]}
            onPress={onApply}
            disabled={!canApply}
          >
            <Text style={styles.primaryButtonText}>
              {eligibilityError
                ? "Build Credit First"
                : info?.eligible
                  ? "Apply for a Loan"
                  : "Not Eligible Yet"}
            </Text>
          </Pressable>
        </View>
      )}

      {/* View Loan History button - Always visible */}
      <View style={{ paddingHorizontal: 20, marginTop: 16 }}>
        <Pressable
          style={({ pressed }) => [
            styles.secondaryButton,
            pressed && styles.secondaryButtonPressed,
          ]}
          onPress={onViewHistory}
        >
          <Text style={styles.secondaryButtonText}>
            View Loan History
          </Text>

          <Text style={styles.secondaryArrow}>
            →
          </Text>
        </Pressable>
      </View>

      {/* Bottom spacing */}
      <View style={styles.bottomSpacer} />
    </ScrollView>
  );
}

/* -------------------------------------------------------------------------- */
/* Styles                                                                     */
/* -------------------------------------------------------------------------- */

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#F7F9FC",
  },

  container: {
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 100,
  },

  loadingContainer: {
    flex: 1,
    backgroundColor: "#F7F9FC",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },

  loadingCard: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 28,
    alignItems: "center",
  },

  loadingTitle: {
    marginTop: 18,
    fontSize: 17,
    fontWeight: "700",
    color: "#111827",
    textAlign: "center",
  },

  loadingSubtitle: {
    marginTop: 7,
    fontSize: 14,
    lineHeight: 20,
    color: "#64748B",
    textAlign: "center",
  },

  /* Header */

  pageHeader: {
    marginBottom: 26,
  },

  eyebrow: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.2,
    color: "#64748B",
    marginBottom: 6,
  },

  pageTitle: {
    fontSize: 30,
    lineHeight: 36,
    fontWeight: "800",
    color: "#111827",
    letterSpacing: -0.7,
  },

  pageSubtitle: {
    marginTop: 6,
    fontSize: 14,
    lineHeight: 20,
    color: "#64748B",
  },

  /* Warning */

  warningCard: {
    flexDirection: "row",
    backgroundColor: "#FFFBEB",
    borderWidth: 1,
    borderColor: "#FDE68A",
    borderRadius: 18,
    padding: 15,
    marginBottom: 22,
  },

  warningIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#FEF3C7",
    alignItems: "center",
    justifyContent: "center",
  },

  warningContent: {
    flex: 1,
    marginLeft: 12,
  },

  warningTitle: {
    fontSize: 14,
    fontWeight: "750",
    color: "#92400E",
  },

  warningText: {
    marginTop: 4,
    fontSize: 13,
    lineHeight: 19,
    color: "#A16207",
  },

  /* Sections */

  sectionHeader: {
    marginBottom: 13,
  },

  sectionTitle: {
    fontSize: 21,
    lineHeight: 27,
    fontWeight: "750",
    color: "#111827",
    letterSpacing: -0.3,
  },

  sectionSubtitle: {
    marginTop: 3,
    fontSize: 13,
    color: "#64748B",
  },

  /* Cards */

  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "#EEF2F7",
    shadowColor: "#0F172A",
    shadowOffset: {
      width: 0,
      height: 5,
    },
    shadowOpacity: 0.045,
    shadowRadius: 16,
    elevation: 2,
  },

  overviewGrid: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 12,
  },

  scoreCard: {
    flex: 1.35,
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 17,
    alignItems: "center",
  },

  tierCard: {
    flex: 1,
    padding: 18,
    minHeight: 208,
  },

  cardLabel: {
    fontSize: 13,
    fontWeight: "650",
    color: "#64748B",
  },

  /* Gauge */

  gaugeWrapper: {
    width: 180,
    height: 102,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 7,
  },

  gaugeValue: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 2,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "baseline",
  },

  gaugeScore: {
    fontSize: 32,
    fontWeight: "850",
    letterSpacing: -1,
    color: "#111827",
  },

  gaugeMaximum: {
    marginLeft: 3,
    fontSize: 12,
    fontWeight: "600",
    color: "#64748B",
  },

  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 100,
    marginTop: 5,
  },

  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },

  statusPillText: {
    fontSize: 12,
    fontWeight: "750",
  },

  /* Tier */

  tierTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  tierIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#ECFDF3",
    alignItems: "center",
    justifyContent: "center",
  },

  tierLetter: {
    fontSize: 56,
    lineHeight: 64,
    fontWeight: "850",
    color: "#111827",
    marginTop: 10,
    letterSpacing: -2,
  },

  tierStatus: {
    fontSize: 13,
    fontWeight: "750",
    color: "#16803C",
    marginTop: -2,
  },

  tierDescription: {
    fontSize: 12,
    lineHeight: 17,
    color: "#64748B",
    marginTop: 9,
  },

  /* Borrowing power */

  borrowingCard: {
    padding: 20,
    marginBottom: 12,
  },

  borrowingHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },

  borrowingAmount: {
    fontSize: 29,
    lineHeight: 35,
    fontWeight: "850",
    color: "#111827",
    letterSpacing: -0.7,
    marginTop: 5,
  },

  walletIconContainer: {
    width: 45,
    height: 45,
    borderRadius: 15,
    backgroundColor: "#EFF6FF",
    alignItems: "center",
    justifyContent: "center",
  },

  borrowingDescription: {
    fontSize: 13,
    lineHeight: 19,
    color: "#64748B",
    marginTop: 4,
    marginBottom: 18,
    maxWidth: "92%",
  },

  limitTrack: {
    height: 9,
    borderRadius: 20,
    backgroundColor: "#E8EDF3",
    overflow: "hidden",
  },

  limitProgress: {
    height: "100%",
    minWidth: 4,
    borderRadius: 20,
    backgroundColor: "#16A34A",
  },

  limitScale: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 8,
  },

  limitScaleText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#94A3B8",
  },

  /* Active loan */

  activeLoanCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "#DCE7F7",
    padding: 19,
    marginBottom: 12,
    shadowColor: "#1D4ED8",
    shadowOffset: {
      width: 0,
      height: 6,
    },
    shadowOpacity: 0.055,
    shadowRadius: 16,
    elevation: 2,
  },

  overdueLoanCard: {
    borderColor: "#FECACA",
  },

  activeLoanHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  activeLoanTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },

  loanStatusIcon: {
    width: 43,
    height: 43,
    borderRadius: 15,
    backgroundColor: "#EFF6FF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 11,
  },

  overdueLoanIcon: {
    backgroundColor: "#FEF2F2",
  },

  activeLoanEyebrow: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.9,
    color: "#64748B",
  },

  activeLoanPurpose: {
    marginTop: 3,
    fontSize: 15,
    fontWeight: "750",
    color: "#111827",
  },

  loanBadge: {
    backgroundColor: "#DCFCE7",
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 100,
  },

  overdueBadge: {
    backgroundColor: "#FEE2E2",
  },

  loanBadgeText: {
    fontSize: 9,
    fontWeight: "850",
    color: "#15803D",
    letterSpacing: 0.5,
  },

  overdueBadgeText: {
    color: "#B91C1C",
  },

  loanBalanceSection: {
    marginTop: 21,
    marginBottom: 17,
  },

  loanBalanceLabel: {
    fontSize: 12,
    color: "#64748B",
  },

  loanBalance: {
    fontSize: 30,
    lineHeight: 36,
    fontWeight: "850",
    color: "#111827",
    letterSpacing: -0.7,
    marginTop: 3,
  },

  loanDue: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 5,
  },

  overdueDueText: {
    color: "#DC2626",
    fontWeight: "650",
  },

  /* Factors */

  factorsCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "#EEF2F7",
    overflow: "hidden",
    shadowColor: "#0F172A",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.035,
    shadowRadius: 15,
    elevation: 2,
  },

  factorsHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 19,
    paddingTop: 19,
    paddingBottom: 15,
  },

  factorsHeaderText: {
    flex: 1,
    paddingRight: 12,
  },

  factorsTitle: {
    fontSize: 17,
    fontWeight: "780",
    color: "#111827",
  },

  factorsSubtitle: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 4,
    lineHeight: 17,
  },

  detailsButton: {
    fontSize: 13,
    fontWeight: "750",
    color: "#1D4ED8",
  },

  factorItem: {
    paddingHorizontal: 19,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
  },

  lastFactorItem: {
    borderBottomWidth: 0,
  },

  factorTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  factorIdentity: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    minWidth: 0,
  },

  factorIcon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },

  factorNameContainer: {
    flex: 1,
    marginLeft: 11,
    minWidth: 0,
  },

  factorName: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1E293B",
  },

  factorDescription: {
    fontSize: 11,
    lineHeight: 16,
    color: "#64748B",
    marginTop: 3,
  },

  factorScore: {
    flexDirection: "row",
    alignItems: "baseline",
    marginLeft: 10,
  },

  factorImpact: {
    fontSize: 13,
    fontWeight: "800",
  },

  factorMax: {
    fontSize: 11,
    color: "#94A3B8",
    fontWeight: "600",
  },

  factorProgressTrack: {
    height: 6,
    backgroundColor: "#E9EEF4",
    borderRadius: 20,
    overflow: "hidden",
    marginTop: 11,
  },

  factorProgress: {
    height: "100%",
    borderRadius: 20,
    minWidth: 3,
  },

  factorImprovement: {
    backgroundColor: "#F8FAFC",
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 9,
    marginTop: 9,
  },

  factorImprovementText: {
    fontSize: 11,
    lineHeight: 16,
    color: "#475569",
  },

  emptyFactors: {
    flexDirection: "row",
    padding: 19,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
  },

  emptyFactorsIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: "#FEF3C7",
    alignItems: "center",
    justifyContent: "center",
  },

  emptyFactorsContent: {
    flex: 1,
    marginLeft: 12,
  },

  emptyFactorsTitle: {
    fontSize: 14,
    fontWeight: "750",
    color: "#334155",
  },

  emptyFactorsText: {
    fontSize: 12,
    lineHeight: 18,
    color: "#64748B",
    marginTop: 4,
  },

  noFactors: {
    padding: 22,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
  },

  noFactorsText: {
    fontSize: 13,
    color: "#64748B",
    textAlign: "center",
  },

  /* Buttons */

  actions: {
    marginTop: 18,
  },

  primaryButton: {
    minHeight: 53,
    borderRadius: 17,
    backgroundColor: "#173B8F",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 18,
  },

  dangerButton: {
    backgroundColor: "#B91C1C",
  },

  disabledButton: {
    backgroundColor: "#CBD5E1",
  },

  buttonPressed: {
    opacity: 0.82,
    transform: [{ scale: 0.985 }],
  },

  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "750",
  },

  secondaryButton: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
    borderRadius: 16,
  },

  secondaryButtonPressed: {
    backgroundColor: "#EFF6FF",
  },

  secondaryButtonText: {
    color: "#1D4ED8",
    fontSize: 14,
    fontWeight: "700",
  },

  secondaryArrow: {
    color: "#1D4ED8",
    fontSize: 18,
    fontWeight: "600",
    marginLeft: 7,
    marginTop: -1,
  },

  bottomSpacer: {
    height: 30,
  },
});