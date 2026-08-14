import React, { useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator, RefreshControl } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@mesob/api/client";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { ArrowLeft01Icon, Briefcase02Icon } from "@hugeicons/core-free-icons";
import { colors, spacing, radius, typography, shadow } from "../../../../../src/theme/tokens";

interface Loan {
  loan_id: string;
  status: string;
  principal_minor: number;
  outstanding_minor: number;
  due_date: string;
  purpose: string;
}

export function LoanHistory({ onBack, onSelectLoan }: { onBack: () => void, onSelectLoan: (id: string) => void }) {
  const [isRefreshing, setIsRefreshing] = useState(false);

  const { data: loansData, isLoading, refetch } = useQuery({ 
    queryKey: ["loans"], 
    queryFn: () => apiFetch<{ data: Loan[] }>("/loans") 
  });

  const loans = loansData?.data ?? [];
  const activeLoans = loans.filter(l => l.status === "ACTIVE" || l.status === "OVERDUE");
  const pastLoans = loans.filter(l => l.status === "REPAID" || l.status === "PAID" || l.status === "CLOSED");

  const onRefresh = async () => {
    setIsRefreshing(true);
    try {
      await refetch();
    } finally {
      setIsRefreshing(false);
    }
  };

  if (isLoading && !isRefreshing) {
    return (
      <View style={[styles.container, { justifyContent: "center", alignItems: "center" }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const renderLoanItem = (item: Loan) => (
    <TouchableOpacity 
      key={item.loan_id} 
      style={[styles.loanCard, shadow.sm]} 
      onPress={() => onSelectLoan(item.loan_id)}
    >
      <View style={styles.loanIconBg}>
        <HugeiconsIcon icon={Briefcase02Icon} size={24} color={colors.primary} />
      </View>
      <View style={styles.loanInfo}>
        <Text style={styles.loanPurpose}>{item.purpose || "Personal Loan"}</Text>
        <Text style={styles.loanAmount}>ETB {(item.principal_minor / 100).toLocaleString()}</Text>
      </View>
      <View style={styles.loanRight}>
        <View style={[styles.badge, item.status === "ACTIVE" || item.status === "OVERDUE" ? styles.badgeActive : styles.badgeInactive]}>
          <Text style={[styles.badgeText, item.status === "ACTIVE" || item.status === "OVERDUE" ? { color: colors.success } : { color: colors.textSecondary }]}>
            {item.status}
          </Text>
        </View>
        <Text style={styles.loanDate}>{item.due_date ? item.due_date.substring(0, 10) : "—"}</Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn}>
          <HugeiconsIcon icon={ArrowLeft01Icon} size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My Loans</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView 
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
          />
        }
      >
        {activeLoans.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Active Loans</Text>
            {activeLoans.map(renderLoanItem)}
          </>
        )}

        {pastLoans.length > 0 && (
          <>
            <Text style={[styles.sectionTitle, activeLoans.length > 0 && { marginTop: 24 }]}>Past Loans</Text>
            {pastLoans.map(renderLoanItem)}
          </>
        )}

        {loans.length === 0 && (
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>You haven't taken any loans yet.</Text>
          </View>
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
  sectionTitle: { ...typography.subheading, marginBottom: 12 },
  loanCard: { 
    flexDirection: "row", 
    backgroundColor: "#FFF", 
    padding: 16, 
    borderRadius: radius.lg, 
    marginBottom: 12,
    alignItems: "center"
  },
  loanIconBg: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  loanInfo: { flex: 1 },
  loanPurpose: { fontSize: 16, fontWeight: "600", color: colors.textPrimary, marginBottom: 4 },
  loanAmount: { fontSize: 14, color: colors.textSecondary },
  loanRight: { alignItems: "flex-end" },
  badge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.sm, marginBottom: 6 },
  badgeActive: { backgroundColor: colors.successLight },
  badgeInactive: { backgroundColor: "#F3F4F6" },
  badgeText: { fontSize: 11, fontWeight: "700" },
  loanDate: { fontSize: 12, color: colors.textTertiary },
  emptyState: { alignItems: "center", padding: 32 },
  emptyText: { color: colors.textSecondary, fontSize: 15 },
});
