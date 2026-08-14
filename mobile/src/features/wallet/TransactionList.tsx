import React from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "../../api/client";
import { useAuthStore } from "../../lib/authStore";
import { colors, radius, spacing } from "../../theme/tokens";
import { HugeiconsIcon } from "@hugeicons/react-native";
import {
  ArrowDownRight01Icon,
  ArrowUpRight01Icon,
  Briefcase02Icon,
  Coins01Icon,
  Shield01Icon,
  Wallet01Icon,
  Invoice01Icon,
} from "@hugeicons/core-free-icons";

export interface Entry {
  id: string;
  direction: "D" | "C";
  amount_minor: number;
  currency?: string;
  type?: string;
  counterparty?: string;
  created_at: string;
}

interface EntriesResponse {
  data: Entry[];
}

function formatDate(iso: string): string {
  if (!iso) return "Recent";
  const d = new Date(iso);
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  if (isToday) {
    return `Today, ${d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;
  }
  return d.toLocaleDateString("en-ET", { day: "numeric", month: "short", year: "numeric" });
}

export function formatTxnTitle(type?: string, counterparty?: string, isCredit?: boolean): string {
  if (counterparty) return counterparty;
  switch (type) {
    case "LOAN_REPAYMENT":
      return "Loan Repayment";
    case "LOAN_DISBURSEMENT":
      return "Loan Disbursement";
    case "IQUB_CONTRIBUTION":
      return "Iqub Contribution";
    case "IDDIR_PAYMENT":
      return "Iddir Premium";
    case "CASH_IN":
      return "Agent Cash In";
    case "CASH_OUT":
      return "Agent Cash Out";
    case "MERCHANT_PAYMENT":
      return "Merchant Payment";
    case "BILL_PAYMENT":
      return "Bill Payment";
    case "TRANSFER":
      return isCredit ? "Money Received" : "Money Transfer";
    default:
      return isCredit ? "Money Received" : "Money Sent";
  }
}

export function getTxnMeta(type?: string, isCredit?: boolean) {
  switch (type) {
    case "LOAN_REPAYMENT":
    case "LOAN_DISBURSEMENT":
      return { icon: Briefcase02Icon, bg: "#EFF6FF", color: "#2563EB", tag: "Loan" };
    case "IQUB_CONTRIBUTION":
      return { icon: Coins01Icon, bg: "#EEF2FF", color: "#4F46E5", tag: "Iqub" };
    case "IDDIR_PAYMENT":
      return { icon: Shield01Icon, bg: "#FFFBEB", color: "#D97706", tag: "Iddir" };
    case "CASH_IN":
    case "CASH_OUT":
      return { icon: Wallet01Icon, bg: "#F0F9FF", color: "#0284C7", tag: "Agent" };
    case "MERCHANT_PAYMENT":
    case "BILL_PAYMENT":
      return { icon: Invoice01Icon, bg: "#FDF2F8", color: "#DB2777", tag: "Payment" };
    default:
      if (isCredit) {
        return { icon: ArrowDownRight01Icon, bg: "#ECFDF5", color: "#059669", tag: "Received" };
      }
      return { icon: ArrowUpRight01Icon, bg: "#F1F5F9", color: "#475569", tag: "Sent" };
  }
}

interface TransactionListProps {
  limit?: number;
  onPressItem?: (item: Entry) => void;
}

export function TransactionList({ limit = 20, onPressItem }: TransactionListProps) {
  const user = useAuthStore((s) => s.user);
  const accountId = user?.walletAccountId ?? "";

  const { data, isLoading } = useQuery<EntriesResponse>({
    queryKey: ["entries", accountId, limit],
    queryFn: () => apiFetch(`/ledger/accounts/${accountId}/entries?limit=${limit}`),
    enabled: !!accountId,
  });

  const entries = (data?.data ?? []).slice(0, limit);

  if (isLoading) {
    return (
      <View style={styles.cardContainer}>
        {[1, 2, 3].map((key) => (
          <View key={key} style={styles.skeletonRow}>
            <View style={styles.skeletonIcon} />
            <View style={{ flex: 1, gap: 6 }}>
              <View style={styles.skeletonLineLong} />
              <View style={styles.skeletonLineShort} />
            </View>
          </View>
        ))}
      </View>
    );
  }

  if (entries.length === 0) {
    return (
      <View style={styles.cardContainer}>
        <View style={styles.empty}>
          <View style={styles.emptyIconBg}>
            <HugeiconsIcon icon={Wallet01Icon} size={28} color="#94A3B8" />
          </View>
          <Text style={styles.emptyTitle}>No transactions yet</Text>
          <Text style={styles.emptyText}>Your recent wallet activity will show up here.</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.cardContainer}>
      {entries.map((item, index) => {
        const isCredit = item.direction === "C";
        const amount = (item.amount_minor / 100).toLocaleString("en-US", { minimumFractionDigits: 2 });
        const label = formatTxnTitle(item.type, item.counterparty, isCredit);
        const meta = getTxnMeta(item.type, isCredit);
        const isLast = index === entries.length - 1;

        return (
          <TouchableOpacity
            key={item.id || index.toString()}
            activeOpacity={onPressItem ? 0.7 : 1}
            onPress={() => onPressItem?.(item)}
          >
            <View style={styles.row}>
              <View style={[styles.iconCircle, { backgroundColor: meta.bg }]}>
                <HugeiconsIcon icon={meta.icon} size={20} color={meta.color} />
              </View>

              <View style={styles.rowMeta}>
                <Text style={styles.rowTitle} numberOfLines={1}>{label}</Text>
                <View style={styles.subRow}>
                  <View style={[styles.tagBadge, { backgroundColor: meta.bg }]}>
                    <Text style={[styles.tagText, { color: meta.color }]}>{meta.tag}</Text>
                  </View>
                  <Text style={styles.rowDate}>{formatDate(item.created_at)}</Text>
                </View>
              </View>

              <View style={styles.amountContainer}>
                <Text style={[styles.rowAmount, isCredit ? styles.amountCredit : styles.amountDebit]}>
                  {isCredit ? "+" : "−"}ETB {amount}
                </Text>
              </View>
            </View>
            {!isLast && <View style={styles.separator} />}
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  cardContainer: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    paddingVertical: 6,
    paddingHorizontal: 4,
    borderWidth: 1,
    borderColor: "rgba(0, 0, 0, 0.05)",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 2,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },
  rowMeta: {
    flex: 1,
    justifyContent: "center",
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
    marginBottom: 4,
  },
  subRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  tagBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  tagText: {
    fontSize: 10,
    fontWeight: "700",
  },
  rowDate: {
    fontSize: 12,
    color: "#64748B",
    fontWeight: "500",
  },
  amountContainer: {
    alignItems: "flex-end",
    justifyContent: "center",
    marginLeft: 8,
  },
  rowAmount: {
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: -0.2,
  },
  amountCredit: {
    color: "#059669",
  },
  amountDebit: {
    color: "#0F172A",
  },
  separator: {
    height: 1,
    backgroundColor: "#F1F5F9",
    marginLeft: 44 + 14 + 16,
    marginRight: 16,
  },
  skeletonRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 16,
    gap: 14,
  },
  skeletonIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#F1F5F9",
  },
  skeletonLineLong: {
    height: 14,
    width: "60%",
    backgroundColor: "#F1F5F9",
    borderRadius: 4,
  },
  skeletonLineShort: {
    height: 10,
    width: "35%",
    backgroundColor: "#F1F5F9",
    borderRadius: 4,
  },
  empty: {
    paddingVertical: 32,
    paddingHorizontal: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyIconBg: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#F8FAFC",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0F172A",
    marginBottom: 4,
  },
  emptyText: {
    fontSize: 13,
    color: "#64748B",
    textAlign: "center",
  },
});
