import React from "react";
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@mesob/api/client";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { ArrowLeft01Icon, ArrowDownRight01Icon } from "@hugeicons/core-free-icons";
import { colors, spacing, radius, typography, shadow } from "../../../../../src/theme/tokens";

interface Transaction {
  id: string;
  amount_minor: number;
  created_at: string;
}

export function TransactionHistory({ loanId, onBack }: { loanId: string, onBack: () => void }) {
  const { data: txData, isLoading } = useQuery({ 
    queryKey: ["loan-transactions", loanId], 
    queryFn: () => apiFetch<{ data: Transaction[] }>(`/loans/${loanId}/transactions`) 
  });

  const txns = txData?.data ?? [];

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn}>
          <HugeiconsIcon icon={ArrowLeft01Icon} size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Transactions</Text>
        <View style={{ width: 40 }} />
      </View>

      {isLoading ? (
        <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          {txns.length > 0 ? txns.map((tx) => (
            <View key={tx.id} style={[styles.card, shadow.sm]}>
              <View style={styles.iconBg}>
                <HugeiconsIcon icon={ArrowDownRight01Icon} size={24} color={colors.success} />
              </View>
              <View style={styles.txInfo}>
                <Text style={styles.txTitle}>Repayment</Text>
                <Text style={styles.txDate}>{new Date(tx.created_at).toLocaleString()}</Text>
              </View>
              <Text style={styles.txAmount}>ETB {(tx.amount_minor / 100).toLocaleString()}</Text>
            </View>
          )) : (
            <View style={styles.emptyState}>
              <Text style={styles.emptyText}>No transactions found for this loan.</Text>
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16 },
  backBtn: { width: 40, height: 40, justifyContent: "center" },
  headerTitle: { ...typography.bodyBold, fontSize: 18 },
  content: { padding: 16, paddingBottom: 100 },
  card: { 
    flexDirection: "row", 
    backgroundColor: "#FFF", 
    padding: 16, 
    borderRadius: radius.lg, 
    marginBottom: 12,
    alignItems: "center"
  },
  iconBg: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.successLight,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  txInfo: { flex: 1 },
  txTitle: { fontSize: 16, fontWeight: "600", color: colors.textPrimary, marginBottom: 4 },
  txDate: { fontSize: 13, color: colors.textSecondary },
  txAmount: { fontSize: 16, fontWeight: "700", color: colors.success },
  emptyState: { alignItems: "center", padding: 32 },
  emptyText: { color: colors.textSecondary, fontSize: 15 },
});
