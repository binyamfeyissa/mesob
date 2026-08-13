import React from "react";
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, ScrollView } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { Svg, Path, Circle } from "react-native-svg";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { 
  Calendar01Icon, 
  Wallet01Icon, 
  Briefcase02Icon, 
  Alert01Icon,
  CheckmarkCircle01Icon,
  Time01Icon,
  InformationCircleIcon
} from "@hugeicons/core-free-icons";
import { apiFetch } from "../../api/client";
import { colors, spacing, radius, typography, shadow } from "../../theme/tokens";

interface EligibilityResponse {
  data: {
    eligible: boolean;
    tier: string;
    score: number;
    ceiling_minor: number;
    factors: { feature: string; impact: number }[];
  };
}

interface Loan {
  loan_id: string;
  status: string;
  outstanding_minor: number;
  due_date: string;
}

async function fetchEligibility(): Promise<EligibilityResponse> {
  return apiFetch("/loans/eligibility");
}

async function fetchLoans(): Promise<{ data: Loan[] }> {
  return apiFetch("/loans");
}

interface Props {
  onApply: () => void;
  onRepay: (loanId: string, outstandingMinor: number) => void;
}

// Simple mapped icons based on feature string
const getFeatureIcon = (feature: string) => {
  const f = feature.toLowerCase();
  if (f.includes("iqub") || f.includes("punctuality")) return Calendar01Icon;
  if (f.includes("saving") || f.includes("balance")) return Wallet01Icon;
  if (f.includes("activity") || f.includes("transaction")) return Time01Icon;
  if (f.includes("age") || f.includes("history")) return Briefcase02Icon;
  if (f.includes("inactivity") || f.includes("debt")) return Alert01Icon;
  return CheckmarkCircle01Icon;
};

// SVG Gauge Component
const ScoreGauge = ({ score, maxScore }: { score: number, maxScore: number }) => {
  const radius = 60;
  const strokeWidth = 14;
  const cx = 80;
  const cy = 80;
  const circumference = Math.PI * radius; // Half circle
  
  // Calculate stroke dashoffset for score
  const percent = Math.min(Math.max(score / maxScore, 0), 1);
  const strokeDashoffset = circumference - (percent * circumference);

  return (
    <View style={styles.gaugeContainer}>
      <Svg width={160} height={90} viewBox="0 0 160 90">
        {/* Background track */}
        <Path
          d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
          fill="none"
          stroke="#E5E7EB"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
        />
        {/* Foreground track */}
        <Path
          d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
          fill="none"
          stroke={colors.primary}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
        />
        {/* Knob */}
        <Circle
          cx={cx + radius * Math.cos(Math.PI - percent * Math.PI)}
          cy={cy - radius * Math.sin(Math.PI - percent * Math.PI)}
          r={strokeWidth / 2 - 2}
          fill="#FFF"
        />
      </Svg>
      
      <View style={styles.gaugeCenterText}>
        <Text style={styles.scoreText}>{score}</Text>
        <Text style={styles.maxScoreText}>/ {maxScore}</Text>
        <Text style={styles.tierText}>Good</Text>
      </View>
    </View>
  );
};

export function LoansDashboard({ onApply, onRepay }: Props) {
  const { data: eligData, isLoading: eligLoading } = useQuery({
    queryKey: ["loan-eligibility"],
    queryFn: fetchEligibility,
    retry: false,
  });

  const { data: loansData, isLoading: loansLoading } = useQuery({ 
    queryKey: ["loans"], 
    queryFn: fetchLoans 
  });

  const info = eligData?.data;
  const loans = loansData?.data ?? [];

  if (eligLoading || loansLoading) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      {/* Credit Profile Card */}
      <Text style={styles.sectionTitle}>Your AI Credit Profile</Text>
      <View style={[styles.card, shadow.sm]}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>Credit Score</Text>
          <HugeiconsIcon icon={InformationCircleIcon} size={16} color={colors.textSecondary} />
        </View>

        <View style={styles.scoreRow}>
          <View style={styles.scoreGaugeWrapper}>
            <ScoreGauge score={info?.score ?? 0} maxScore={850} />
          </View>
          <View style={styles.tierCircle}>
            <Text style={styles.tierLetter}>{info?.tier ?? "N/A"}</Text>
            <Text style={styles.tierLabel}>Tier</Text>
          </View>
        </View>

        <View style={styles.limitsRow}>
          <View>
            <Text style={styles.limitLabel}>Recommended Loan Limit</Text>
            <Text style={styles.limitAmount}>ETB {((info?.ceiling_minor ?? 0) / 100).toLocaleString()}</Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={styles.limitLabel}>Interest Rate (Monthly)</Text>
            <Text style={styles.interestRate}>2.3%</Text>
          </View>
        </View>
      </View>

      {/* Factors List */}
      <Text style={[styles.sectionTitle, { marginTop: spacing.md }]}>
        What influenced your score? <HugeiconsIcon icon={InformationCircleIcon} size={14} color={colors.textSecondary} />
      </Text>
      
      <View style={[styles.card, shadow.sm, { padding: 0 }]}>
        {info?.factors?.map((factor, index) => {
          const isPositive = factor.impact >= 0;
          return (
            <View key={index} style={[styles.factorRow, index !== info.factors.length - 1 && styles.borderBottom]}>
              <View style={[styles.iconBox, { backgroundColor: isPositive ? colors.primaryLight : colors.errorLight }]}>
                <HugeiconsIcon icon={getFeatureIcon(factor.feature)} size={20} color={isPositive ? colors.primary : colors.error} />
              </View>
              <View style={styles.factorInfo}>
                <Text style={styles.factorTitle}>{factor.feature}</Text>
                <Text style={styles.factorDesc}>Based on your recent activity</Text>
              </View>
              <Text style={[styles.factorImpact, { color: isPositive ? colors.success : colors.error }]}>
                {isPositive ? "+" : ""}{factor.impact}
              </Text>
            </View>
          );
        })}
        {(!info?.factors || info.factors.length === 0) && (
          <View style={styles.emptyFactors}>
            <Text style={styles.emptyText}>Not enough history to generate score factors.</Text>
          </View>
        )}
      </View>

      {/* Active Loans */}
      {loans.length > 0 && (
        <>
          <Text style={[styles.sectionTitle, { marginTop: spacing.md }]}>Active Loans</Text>
          <View style={[styles.card, shadow.sm, { padding: 0, overflow: 'hidden' }]}>
            {loans.map((item, index) => {
              const isActive = item.status === "ACTIVE";
              return (
                <View key={item.loan_id} style={[styles.loanRow, index !== loans.length - 1 && styles.borderBottom]}>
                  <View style={styles.loanInfo}>
                    <Text style={styles.loanAmount}>ETB {(item.outstanding_minor / 100).toLocaleString()}</Text>
                    <Text style={styles.loanDue}>Due: {item.due_date}</Text>
                  </View>
                  <View style={styles.loanRight}>
                    <View style={[styles.badge, isActive ? styles.badgeActive : styles.badgeInactive]}>
                      <Text style={[styles.badgeText, isActive ? { color: colors.success } : { color: colors.textSecondary }]}>
                        {item.status}
                      </Text>
                    </View>
                    {isActive && (
                      <TouchableOpacity
                        style={styles.repayBtn}
                        onPress={() => onRepay(item.loan_id, item.outstanding_minor)}
                      >
                        <Text style={styles.repayBtnText}>Repay</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        </>
      )}

      {/* Apply Button */}
      <TouchableOpacity style={styles.viewOffersBtn} onPress={onApply}>
        <Text style={styles.viewOffersText}>View Loan Offers</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: spacing.md,
    paddingBottom: 100,
  },
  loader: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  sectionTitle: {
    ...typography.subheading,
    marginBottom: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: spacing.sm,
  },
  cardTitle: {
    ...typography.bodyBold,
  },
  scoreRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginVertical: spacing.md,
    paddingHorizontal: spacing.sm,
  },
  scoreGaugeWrapper: {
    width: 160,
    height: 90,
    position: "relative",
  },
  gaugeContainer: {
    alignItems: "center",
  },
  gaugeCenterText: {
    position: "absolute",
    bottom: -5,
    alignItems: "center",
  },
  scoreText: {
    fontSize: 32,
    fontWeight: "800",
    color: colors.primaryDark,
    lineHeight: 38,
  },
  maxScoreText: {
    fontSize: 14,
    color: colors.textSecondary,
    fontWeight: "500",
  },
  tierText: {
    fontSize: 12,
    color: colors.success,
    fontWeight: "600",
    marginTop: 2,
  },
  tierCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#EFF6FF", // very light blue
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: colors.primary,
  },
  tierLetter: {
    fontSize: 24,
    fontWeight: "800",
    color: colors.primary,
    lineHeight: 28,
  },
  tierLabel: {
    fontSize: 10,
    color: colors.primary,
    fontWeight: "600",
  },
  limitsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  limitLabel: {
    ...typography.micro,
    marginBottom: 4,
  },
  limitAmount: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.primaryDark,
  },
  interestRate: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.success,
  },
  factorRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: spacing.md,
  },
  borderBottom: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    marginRight: spacing.md,
  },
  factorInfo: {
    flex: 1,
  },
  factorTitle: {
    ...typography.bodyBold,
    fontSize: 15,
  },
  factorDesc: {
    ...typography.caption,
    fontSize: 13,
  },
  factorImpact: {
    ...typography.bodyBold,
    fontSize: 16,
  },
  emptyFactors: {
    padding: spacing.lg,
    alignItems: "center",
  },
  emptyText: {
    ...typography.caption,
  },
  loanRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: spacing.md,
  },
  loanInfo: {
    flex: 1,
  },
  loanAmount: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.textPrimary,
  },
  loanDue: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  loanRight: {
    alignItems: "flex-end",
    gap: spacing.sm,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.sm,
  },
  badgeActive: {
    backgroundColor: colors.successLight,
  },
  badgeInactive: {
    backgroundColor: "#F3F4F6",
  },
  badgeText: {
    fontSize: 12,
    fontWeight: "600",
  },
  repayBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.sm,
  },
  repayBtnText: {
    color: "#FFF",
    fontSize: 13,
    fontWeight: "600",
  },
  viewOffersBtn: {
    backgroundColor: colors.primaryDark,
    paddingVertical: 16,
    borderRadius: radius.lg,
    alignItems: "center",
    marginTop: spacing.sm,
    shadowColor: colors.primaryDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  viewOffersText: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "700",
  },
});
