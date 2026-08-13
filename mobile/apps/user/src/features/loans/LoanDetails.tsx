import React from "react";
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@mesob/api/client";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { ArrowLeft01Icon, Briefcase02Icon, ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { colors, spacing, radius, typography, shadow } from "../../../../../src/theme/tokens";

interface Loan {
  loan_id: string;
  status: string;
  principal_minor: number;
  fee_minor: number;
  outstanding_minor: number;
  created_at: string;
  due_date: string;
  purpose: string;
}

export function LoanDetails({ loanId, onBack, onViewTransactions, onRepay }: { loanId: string, onBack: () => void, onViewTransactions: () => void, onRepay: (id: string, out: number) => void }) {
  const { data: loansData, isLoading } = useQuery({ 
    queryKey: ["loans"], 
    queryFn: () => apiFetch<{ data: Loan[] }>("/loans") 
  });

  const loan = loansData?.data?.find(l => l.loan_id === loanId);

  if (isLoading) {
    return (
      <View style={[styles.container, { justifyContent: "center", alignItems: "center" }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!loan) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onBack} style={styles.backBtn}>
            <HugeiconsIcon icon={ArrowLeft01Icon} size={24} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ color: colors.textSecondary }}>Loan not found</Text>
        </View>
      </View>
    );
  }

  const isActive = loan.status === "ACTIVE" || loan.status === "OVERDUE";
  const totalRepayment = (loan.principal_minor + loan.fee_minor) / 100;
  const outstanding = loan.outstanding_minor / 100;
  const paid = totalRepayment - outstanding;
  const progress = Math.min(Math.max(paid / totalRepayment, 0), 1);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn}>
          <HugeiconsIcon icon={ArrowLeft01Icon} size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Loan Details</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={[styles.card, shadow.sm, { alignItems: "center", paddingVertical: 24 }]}>
          <View style={styles.iconBg}>
            <HugeiconsIcon icon={Briefcase02Icon} size={32} color={colors.primary} />
          </View>
          <Text style={styles.loanPurpose}>{loan.purpose || "Loan"}</Text>
          <View style={[styles.badge, isActive ? styles.badgeActive : styles.badgeInactive]}>
            <Text style={[styles.badgeText, isActive ? { color: colors.success } : { color: colors.textSecondary }]}>
              {loan.status}
            </Text>
          </View>

          <Text style={styles.amountLabel}>Outstanding Balance</Text>
          <Text style={styles.amountValue}>ETB {outstanding.toLocaleString(undefined, {minimumFractionDigits: 2})}</Text>
          
          <View style={styles.progressContainer}>
            <View style={styles.progressBarBg}>
              <View style={[styles.progressBarFill, { width: `${progress * 100}%` }]} />
            </View>
            <View style={styles.progressTextRow}>
              <Text style={styles.progressText}>ETB {paid.toLocaleString()} Paid</Text>
              <Text style={styles.progressText}>ETB {totalRepayment.toLocaleString()} Total</Text>
            </View>
          </View>
        </View>

        <View style={[styles.detailsCard, shadow.sm]}>
          <Text style={styles.sectionTitle}>Details</Text>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Loan Amount</Text>
            <Text style={styles.detailValue}>ETB {(loan.principal_minor / 100).toLocaleString()}</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Fee (5%)</Text>
            <Text style={styles.detailValue}>ETB {(loan.fee_minor / 100).toLocaleString()}</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Created On</Text>
            <Text style={styles.detailValue}>{new Date(loan.created_at).toLocaleDateString()}</Text>
          </View>
          <View style={[styles.detailRow, { borderBottomWidth: 0 }]}>
            <Text style={styles.detailLabel}>Due Date</Text>
            <Text style={styles.detailValue}>{new Date(loan.due_date).toLocaleDateString()}</Text>
          </View>
        </View>

        <TouchableOpacity style={[styles.transactionsBtn, shadow.sm]} onPress={onViewTransactions}>
          <Text style={styles.transactionsBtnText}>View Transactions</Text>
          <HugeiconsIcon icon={ArrowRight01Icon} size={20} color={colors.primary} />
        </TouchableOpacity>

        {isActive && (
          <TouchableOpacity 
            style={styles.primaryBtn} 
            onPress={() => onRepay(loan.loan_id, loan.outstanding_minor)}
          >
            <Text style={styles.primaryBtnText}>Make Repayment</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16 },
  backBtn: { width: 40, height: 40, justifyContent: "center" },
  headerTitle: { ...typography.bodyBold, fontSize: 18 },
  content: { padding: 16, paddingBottom: 100 },
  card: { backgroundColor: "#FFF", borderRadius: radius.lg, padding: 16, marginBottom: 16 },
  iconBg: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.primaryLight, alignItems: "center", justifyContent: "center", marginBottom: 12 },
  loanPurpose: { fontSize: 20, fontWeight: "700", color: colors.textPrimary, marginBottom: 8 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.sm, marginBottom: 24 },
  badgeActive: { backgroundColor: colors.successLight },
  badgeInactive: { backgroundColor: "#F3F4F6" },
  badgeText: { fontSize: 12, fontWeight: "700" },
  amountLabel: { fontSize: 14, color: colors.textSecondary, marginBottom: 4 },
  amountValue: { fontSize: 32, fontWeight: "800", color: colors.textPrimary, marginBottom: 24 },
  progressContainer: { width: "100%", paddingHorizontal: 16 },
  progressBarBg: { height: 8, backgroundColor: "#E5E7EB", borderRadius: 4, width: "100%", overflow: "hidden" },
  progressBarFill: { height: 8, backgroundColor: colors.success, borderRadius: 4 },
  progressTextRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 8 },
  progressText: { fontSize: 12, color: colors.textSecondary, fontWeight: "500" },
  detailsCard: { backgroundColor: "#FFF", borderRadius: radius.lg, padding: 16, marginBottom: 16 },
  sectionTitle: { ...typography.bodyBold, marginBottom: 16 },
  detailRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  detailLabel: { fontSize: 14, color: colors.textSecondary },
  detailValue: { fontSize: 14, fontWeight: "600", color: colors.textPrimary },
  transactionsBtn: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", backgroundColor: "#FFF", padding: 16, borderRadius: radius.lg, marginBottom: 24 },
  transactionsBtnText: { fontSize: 15, fontWeight: "600", color: colors.primary },
  primaryBtn: { backgroundColor: colors.primaryDark, paddingVertical: 16, borderRadius: radius.lg, alignItems: "center" },
  primaryBtnText: { color: "#FFF", fontSize: 16, fontWeight: "700" },
});
