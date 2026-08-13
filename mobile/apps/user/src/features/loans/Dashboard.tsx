import React from "react";
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@mesob/api/client";
import { Svg, Path } from "react-native-svg";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { 
  CheckmarkCircle02Icon, 
  Wallet01Icon, 
  Time02Icon, 
  Alert01Icon,
  Home01Icon
} from "@hugeicons/core-free-icons";
import { colors, spacing, radius, typography, shadow } from "../../../../../src/theme/tokens";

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
  purpose: string;
  repaid_at: string;
}

const getFactorDetails = (feature: string) => {
  const f = feature.toLowerCase();
  if (f.includes("iqub") || f.includes("punctuality")) return { max: 200, icon: Home01Icon, color: "#3B82F6", bg: "#EFF6FF" };
  if (f.includes("tenure")) return { max: 100, icon: Time02Icon, color: "#1E3A8A", bg: "#DBEAFE" };
  if (f.includes("saving") || f.includes("velocity")) return { max: 150, icon: Wallet01Icon, color: "#6D28D9", bg: "#F3E8FF" };
  if (f.includes("repaid")) return { max: 200, icon: CheckmarkCircle02Icon, color: "#16A34A", bg: "#DCFCE7" };
  if (f.includes("default")) return { max: 300, icon: Alert01Icon, color: "#DC2626", bg: "#FEE2E2" };
  return { max: 100, icon: CheckmarkCircle02Icon, color: "#16A34A", bg: "#DCFCE7" };
};

const ScoreGauge = ({ score, label = "Good", color = "#22C55E" }: { score: number, label?: string, color?: string }) => {
  const maxScore = 1000;
  const r = 55;
  const strokeW = 12;
  const cx = 80;
  const cy = 70;
  const circumference = Math.PI * r; 
  const percent = Math.min(Math.max(score / maxScore, 0), 1);
  const offset = circumference - (percent * circumference);

  return (
    <View style={styles.gaugeContainer}>
      <Svg width={160} height={75} viewBox="0 0 160 75">
        <Path d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`} fill="none" stroke="#F3F4F6" strokeWidth={strokeW} strokeLinecap="round" />
        <Path d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`} fill="none" stroke={color} strokeWidth={strokeW} strokeDasharray={circumference} strokeDashoffset={offset} strokeLinecap="round" />
      </Svg>
      <View style={styles.gaugeCenterText}>
        <Text style={styles.scoreText}>{score}<Text style={styles.scoreTextSmall}> / 1000</Text></Text>
        <View style={[styles.badge, { backgroundColor: color + "20" }]}>
          <Text style={[styles.badgeText, { color: color }]}>{label}</Text>
        </View>
      </View>
    </View>
  );
};

export function Dashboard({ onApply, onViewHistory, onRepay }: { onApply: () => void, onViewHistory: () => void, onRepay: (id: string, out: number) => void }) {
  const { data: eligData, isLoading: eligLoading, isError: eligError, error: eligErrorData } = useQuery({ queryKey: ["loan-eligibility"], queryFn: () => apiFetch<EligibilityResponse>("/loans/eligibility"), retry: false });
  const { data: loansData, isLoading: loansLoading } = useQuery({ queryKey: ["loans"], queryFn: () => apiFetch<{ data: Loan[] }>("/loans") });

  const info = eligData?.data;
  const loans = loansData?.data ?? [];
  const activeLoan = loans.find(l => l.status === "ACTIVE" || l.status === "OVERDUE");
  const ceiling = (info?.ceiling_minor ?? 0) / 100;
  
  const errorMessage = eligError ? (eligErrorData as Error).message : null;
  const hasHistoryError = errorMessage?.toLowerCase().includes("history");

  if (eligLoading || loansLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: "#F7F9FC", justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      
      <Text style={styles.sectionTitle}>Your Credit Overview</Text>
      
      <View style={styles.row}>
        {/* Credit Score Card */}
        <View style={[styles.card, styles.scoreCard]}>
          <Text style={styles.cardTitleCenter}>Credit Score</Text>
          <ScoreGauge 
            score={info?.score ?? 0} 
            label={eligError ? "No Data" : "Good"} 
            color={eligError ? "#9CA3AF" : "#22C55E"} 
          />
        </View>

        {/* Credit Tier Card */}
        <View style={[styles.card, styles.tierCard]}>
          <Text style={styles.cardTitleCenter}>Credit Tier</Text>
          <Text style={styles.tierLetter}>{info?.tier ?? "N/A"}</Text>
          <Text style={styles.tierSub}>{eligError ? "Build History" : "Good Standing"}</Text>
        </View>
      </View>

      {/* Loan Limit Card */}
      <View style={[styles.card, styles.limitCard]}>
        <Text style={styles.limitTitle}>Your Loan Limit</Text>
        <Text style={styles.limitAmount}>ETB {ceiling.toLocaleString()}</Text>
        <Text style={styles.limitSub}>{eligError ? "Start transacting to unlock loans" : "You can borrow up to this amount"}</Text>
        
        <View style={styles.progressBarBg}>
          <View style={[styles.progressBarFill, { width: eligError ? "0%" : "100%", backgroundColor: eligError ? "#9CA3AF" : "#22C55E" }]} />
        </View>
        <View style={styles.limitLabelsRow}>
          <Text style={styles.limitLabel}>0</Text>
          <Text style={styles.limitLabel}>{ceiling.toLocaleString()}</Text>
        </View>
      </View>

      {/* Factors Card */}
      <View style={[styles.card, { padding: 0 }]}>
        <View style={styles.factorsHeader}>
          <Text style={styles.factorsTitle}>Why your score is {info?.score ?? 0}</Text>
          <TouchableOpacity>
            <Text style={styles.seeDetailsText}>See details</Text>
          </TouchableOpacity>
        </View>
        
        {eligError ? (
          <View style={styles.factorRow}>
            <View style={styles.factorRowLeft}>
              <View style={[styles.iconCircle, { backgroundColor: "#F3F4F6" }]}>
                <HugeiconsIcon icon={Alert01Icon} size={18} color="#6B7280" />
              </View>
              <Text style={styles.factorName}>{hasHistoryError ? "Insufficient History" : "Data Unavailable"}</Text>
            </View>
            <View style={styles.factorRowRight}>
              <Text style={[styles.factorScoreText, { color: "#6B7280", width: "auto" }]}>
                {hasHistoryError ? "Keep transacting to build credit" : errorMessage || "Could not fetch score"}
              </Text>
            </View>
          </View>
        ) : (
          info?.factors?.map((factor, index) => {
            const details = getFactorDetails(factor.feature);
            const progressVal = Math.min(Math.max(Math.abs(factor.impact) / Math.abs(details.max), 0), 1);
            return (
              <View key={index} style={styles.factorRow}>
                <View style={styles.factorRowLeft}>
                  <View style={[styles.iconCircle, { backgroundColor: details.bg }]}>
                    <HugeiconsIcon icon={details.icon} size={18} color={details.color} />
                  </View>
                  <Text style={styles.factorName}>{factor.feature}</Text>
                </View>
                
                <View style={styles.factorRowRight}>
                  <View style={styles.factorBarBg}>
                    <View style={[styles.factorBarFill, { width: `${progressVal * 100}%`, backgroundColor: details.color }]} />
                  </View>
                  <Text style={[styles.factorScoreText, { color: details.color }]}>
                    +{factor.impact} <Text style={styles.factorMaxText}>/ {details.max}</Text>
                  </Text>
                </View>
              </View>
            );
          })
        )}
      </View>

      {/* Actions */}
      {activeLoan ? (
        <View style={[styles.card, { marginTop: spacing.lg }]}>
          <View style={{flexDirection:"row", justifyContent:"space-between", alignItems: "center"}}>
            <Text style={styles.loanPurpose}>{activeLoan.purpose || "Active Loan"}</Text>
            <View style={styles.activeBadge}><Text style={styles.activeBadgeText}>ACTIVE</Text></View>
          </View>
          <Text style={styles.loanSubText}>Outstanding Balance</Text>
          <Text style={styles.loanBalanceText}>ETB {(activeLoan.outstanding_minor / 100).toLocaleString()}</Text>
          <Text style={styles.loanDueText}>Due {new Date(activeLoan.due_date).toLocaleDateString()}</Text>
          <TouchableOpacity style={styles.primaryBtn} onPress={() => onRepay(activeLoan.loan_id, activeLoan.outstanding_minor)}>
            <Text style={styles.primaryBtnText}>Repay Loan</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.actionsContainer}>
          <TouchableOpacity 
            style={[styles.primaryBtn, eligError && { backgroundColor: "#9CA3AF" }]} 
            onPress={onApply}
            disabled={!!eligError || (info && !info.eligible)}
          >
            <Text style={styles.primaryBtnText}>
              {eligError ? "Not Eligible Yet" : "Apply for a Loan"}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.historyBtn} onPress={onViewHistory}>
            <Text style={styles.historyBtnText}>View Loan History</Text>
          </TouchableOpacity>
        </View>
      )}

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { 
    padding: spacing.md, 
    paddingBottom: 120,
    backgroundColor: "#F7F9FC",
  },
  sectionTitle: { 
    fontSize: 20,
    fontWeight: "700",
    color: colors.textPrimary,
    marginBottom: spacing.md 
  },
  row: { 
    flexDirection: "row", 
    marginBottom: spacing.md 
  },
  card: { 
    backgroundColor: "#FFF", 
    borderRadius: radius.xl, 
    padding: spacing.md,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 2,
  },
  scoreCard: { 
    flex: 1.5, 
    marginRight: spacing.sm, 
    alignItems: "center",
    paddingVertical: spacing.lg,
  },
  tierCard: { 
    flex: 1, 
    alignItems: "center", 
    justifyContent: "center",
    paddingVertical: spacing.lg,
  },
  cardTitleCenter: { 
    fontSize: 14,
    fontWeight: "600",
    color: colors.textSecondary,
    marginBottom: 16 
  },
  gaugeContainer: { 
    alignItems: "center", 
    position: "relative" 
  },
  gaugeCenterText: { 
    position: "absolute", 
    bottom: -5, 
    alignItems: "center" 
  },
  scoreText: { 
    fontSize: 32, 
    fontWeight: "800", 
    color: colors.textPrimary 
  },
  scoreTextSmall: { 
    fontSize: 14, 
    fontWeight: "600", 
    color: colors.textSecondary 
  },
  badge: { 
    backgroundColor: "#DCFCE7", 
    paddingHorizontal: 12, 
    paddingVertical: 4, 
    borderRadius: radius.full, 
    marginTop: 4 
  },
  badgeText: { 
    fontSize: 12, 
    color: "#16A34A", 
    fontWeight: "700" 
  },
  tierLetter: { 
    fontSize: 48, 
    fontWeight: "800", 
    color: colors.textPrimary, 
    marginTop: 8 
  },
  tierSub: { 
    fontSize: 13, 
    color: "#16A34A", 
    fontWeight: "600", 
    marginTop: 4 
  },
  limitCard: { 
    marginBottom: spacing.md,
    padding: spacing.lg,
  },
  limitTitle: { 
    fontSize: 15,
    fontWeight: "600",
    color: colors.textSecondary,
  },
  limitAmount: { 
    fontSize: 28, 
    fontWeight: "800", 
    color: colors.textPrimary,
    marginTop: 4,
  },
  limitSub: { 
    fontSize: 13, 
    color: colors.textSecondary, 
    marginBottom: 20,
    marginTop: 4,
  },
  progressBarBg: { 
    height: 8, 
    backgroundColor: "#E5E7EB", 
    borderRadius: 4 
  },
  progressBarFill: { 
    height: 8, 
    borderRadius: 4,
    backgroundColor: "#22C55E",
  },
  limitLabelsRow: {
    flexDirection: "row", 
    justifyContent: "space-between", 
    marginTop: 8 
  },
  limitLabel: {
    fontSize: 13, 
    color: colors.textSecondary,
    fontWeight: "500",
  },
  factorsHeader: { 
    flexDirection: "row", 
    justifyContent: "space-between", 
    alignItems: "center",
    padding: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  factorsTitle: { 
    fontSize: 16,
    fontWeight: "700",
    color: colors.textPrimary,
  },
  seeDetailsText: { 
    fontSize: 14, 
    color: "#3B82F6", 
    fontWeight: "600" 
  },
  factorRow: { 
    flexDirection: "row", 
    alignItems: "center", 
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg, 
    paddingVertical: 16, 
    borderBottomWidth: 1, 
    borderBottomColor: "#F3F4F6",
  },
  factorRowLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  factorName: { 
    fontSize: 15, 
    fontWeight: "600", 
    color: colors.textPrimary, 
    marginLeft: 12,
  },
  factorRowRight: {
    flexDirection: "row",
    alignItems: "center",
  },
  factorBarBg: { 
    width: 60,
    height: 6, 
    backgroundColor: "#E5E7EB", 
    borderRadius: 3,
    marginRight: 12,
  },
  factorBarFill: { 
    height: 6, 
    borderRadius: 3 
  },
  factorScoreText: { 
    fontSize: 13, 
    fontWeight: "700",
    width: 70,
    textAlign: "right",
  },
  factorMaxText: {
    color: colors.textSecondary,
    fontWeight: "500",
  },
  actionsContainer: {
    marginTop: spacing.xl,
  },
  primaryBtn: { 
    backgroundColor: "#1E3A8A", // dark blue from screenshot
    paddingVertical: 16, 
    borderRadius: radius.full, 
    alignItems: "center", 
  },
  primaryBtnText: { 
    color: "#FFF", 
    fontSize: 16, 
    fontWeight: "700" 
  },
  historyBtn: { 
    paddingVertical: 16, 
    alignItems: "center", 
    marginTop: 8 
  },
  historyBtnText: { 
    color: "#3B82F6", 
    fontSize: 15, 
    fontWeight: "600" 
  },
  loanPurpose: { 
    fontSize: 16, 
    fontWeight: "700", 
    color: colors.textPrimary 
  },
  activeBadge: { 
    backgroundColor: "#DCFCE7", 
    paddingHorizontal: 10, 
    paddingVertical: 4, 
    borderRadius: radius.full 
  },
  activeBadgeText: { 
    fontSize: 11, 
    color: "#16A34A", 
    fontWeight: "700" 
  },
  loanSubText: { 
    fontSize: 13, 
    color: colors.textSecondary, 
    marginTop: spacing.md 
  },
  loanBalanceText: { 
    fontSize: 28, 
    fontWeight: "800", 
    color: colors.textPrimary, 
    marginVertical: 4 
  },
  loanDueText: { 
    fontSize: 14, 
    color: colors.textSecondary,
    marginBottom: spacing.md,
  },
});
