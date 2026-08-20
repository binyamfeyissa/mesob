import React, { useState, useMemo, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useFocusEffect } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "../../../../src/api/client";
import { useAuthStore } from "../../../../src/lib/authStore";
import { colors } from "../../../../src/theme/tokens";
import { HugeiconsIcon } from "@hugeicons/react-native";
import {
  ArrowLeft01Icon,
  ArrowDownRight01Icon,
  ArrowUpRight01Icon,
  Briefcase02Icon,
  Coins01Icon,
  Shield01Icon,
  Wallet01Icon,
  Invoice01Icon,
  FilterIcon,
  Cancel01Icon,
  CheckmarkCircle02Icon,
} from "@hugeicons/core-free-icons";
import { formatTxnTitle, getTxnMeta, Entry } from "../../../../src/features/wallet/TransactionList";

const ITEMS_PER_PAGE = 10;

type FilterType = "ALL" | "RECEIVED" | "SENT" | "LOANS" | "IQUB" | "IDDIR";

export default function AllTransactionsScreen() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const accountId = user?.walletAccountId ?? "";

  const [activeFilter, setActiveFilter] = useState<FilterType>("ALL");
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedTx, setSelectedTx] = useState<Entry | null>(null);

  // Fetch up to 100 entries so we can paginate smoothly locally or by page index
  const { data, isLoading, refetch, isRefetching } = useQuery<{ data: Entry[] }>({
    queryKey: ["all-entries", accountId],
    queryFn: () => apiFetch(`/ledger/accounts/${accountId}/entries?limit=100`),
    enabled: !!accountId,
    staleTime: 0,
    refetchOnMount: "always",
  });

  // Always refetch fresh data every time the screen comes into focus
  useFocusEffect(
    useCallback(() => {
      if (accountId) {
        refetch();
      }
    }, [accountId, refetch])
  );

  const allEntries = data?.data ?? [];

  // Filter entries based on active filter chip
  const filteredEntries = useMemo(() => {
    return allEntries.filter((item) => {
      const isCredit = item.direction === "C";
      const type = item.type || "";

      switch (activeFilter) {
        case "RECEIVED":
          return isCredit;
        case "SENT":
          return !isCredit;
        case "LOANS":
          return type.includes("LOAN");
        case "IQUB":
          return type.includes("IQUB");
        case "IDDIR":
          return type.includes("IDDIR");
        default:
          return true;
      }
    });
  }, [allEntries, activeFilter]);

  // Statistics calculation for loaded page / total
  const stats = useMemo(() => {
    let totalIn = 0;
    let totalOut = 0;
    allEntries.forEach((e) => {
      if (e.direction === "C") {
        totalIn += e.amount_minor;
      } else {
        totalOut += e.amount_minor;
      }
    });
    return {
      totalIn: (totalIn / 100).toLocaleString("en-US", { minimumFractionDigits: 2 }),
      totalOut: (totalOut / 100).toLocaleString("en-US", { minimumFractionDigits: 2 }),
      totalCount: allEntries.length,
    };
  }, [allEntries]);

  // Pagination logic (load 10 data at a time)
  const totalPages = Math.max(1, Math.ceil(filteredEntries.length / ITEMS_PER_PAGE));
  const validPage = Math.min(currentPage, totalPages);
  
  const startIndex = (validPage - 1) * ITEMS_PER_PAGE;
  const pageEntries = filteredEntries.slice(startIndex, startIndex + ITEMS_PER_PAGE);

  const handleFilterChange = (filter: FilterType) => {
    setActiveFilter(filter);
    setCurrentPage(1);
  };

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <HugeiconsIcon icon={ArrowLeft01Icon} size={22} color="#0F172A" strokeWidth={2} />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Transaction History</Text>

        <TouchableOpacity style={styles.filterHeaderBtn} onPress={() => refetch()}>
          <HugeiconsIcon icon={FilterIcon} size={20} color="#0F172A" />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={refetch}
            colors={["#1B4FDE"]}
            tintColor="#1B4FDE"
          />
        }
      >
        {/* Overview Stats Card */}
        <View style={styles.statsCard}>
          <View style={styles.statsRow}>
            <View style={styles.statCol}>
              <View style={styles.statIconBadgeGreen}>
                <HugeiconsIcon icon={ArrowDownRight01Icon} size={16} color="#059669" />
              </View>
              <Text style={styles.statLabel}>Total In</Text>
              <Text style={[styles.statValue, { color: "#059669" }]}>+ETB {stats.totalIn}</Text>
            </View>

            <View style={styles.statDivider} />

            <View style={styles.statCol}>
              <View style={styles.statIconBadgeSlate}>
                <HugeiconsIcon icon={ArrowUpRight01Icon} size={16} color="#475569" />
              </View>
              <Text style={styles.statLabel}>Total Out</Text>
              <Text style={[styles.statValue, { color: "#0F172A" }]}>−ETB {stats.totalOut}</Text>
            </View>
          </View>
        </View>

        {/* Filter Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filterScroll}
          contentContainerStyle={styles.filterContainer}
        >
          {(
            [
              { key: "ALL", label: "All" },
              { key: "RECEIVED", label: "Received" },
              { key: "SENT", label: "Sent" },
              { key: "LOANS", label: "Loans" },
              { key: "IQUB", label: "Iqub" },
              { key: "IDDIR", label: "Iddir" },
            ] as const
          ).map((f) => {
            const isSelected = activeFilter === f.key;
            return (
              <TouchableOpacity
                key={f.key}
                style={[styles.filterChip, isSelected && styles.filterChipActive]}
                onPress={() => handleFilterChange(f.key)}
              >
                <Text style={[styles.filterChipText, isSelected && styles.filterChipTextActive]}>
                  {f.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Page Info */}
        <View style={styles.pageMetaRow}>
          <Text style={styles.pageMetaText}>
            Showing {filteredEntries.length === 0 ? 0 : startIndex + 1}–
            {Math.min(startIndex + ITEMS_PER_PAGE, filteredEntries.length)} of {filteredEntries.length} items
          </Text>
          <Text style={styles.pageBadge}>
            10 / page
          </Text>
        </View>

        {/* Transactions List */}
        {isLoading || isRefetching ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>Fetching transactions...</Text>
          </View>
        ) : pageEntries.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconBg}>
              <HugeiconsIcon icon={Wallet01Icon} size={32} color="#94A3B8" />
            </View>
            <Text style={styles.emptyTitle}>No matching transactions</Text>
            <Text style={styles.emptySub}>No transaction activity found for this filter.</Text>
          </View>
        ) : (
          <View style={styles.cardContainer}>
            {pageEntries.map((item, index) => {
              const isCredit = item.direction === "C";
              const amount = (item.amount_minor / 100).toLocaleString("en-US", {
                minimumFractionDigits: 2,
              });
              const label = formatTxnTitle(item.type, item.counterparty, isCredit);
              const meta = getTxnMeta(item.type, isCredit);
              const isLast = index === pageEntries.length - 1;

              return (
                <TouchableOpacity
                  key={item.id || index.toString()}
                  activeOpacity={0.7}
                  onPress={() => setSelectedTx(item)}
                >
                  <View style={styles.row}>
                    <View style={[styles.iconCircle, { backgroundColor: meta.bg }]}>
                      <HugeiconsIcon icon={meta.icon} size={19} color={meta.color} />
                    </View>

                    <View style={styles.rowMeta}>
                      <Text style={styles.rowTitle} numberOfLines={1} ellipsizeMode="tail">
                        {label}
                      </Text>
                      <Text style={styles.rowSubtitle} numberOfLines={1}>
                        {item.created_at
                          ? new Date(item.created_at).toLocaleDateString("en-US", {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })
                          : "Recent"}{" "}
                        • {meta.tag}
                      </Text>
                    </View>

                    <View style={styles.amountContainer}>
                      <Text
                        style={[
                          styles.rowAmount,
                          isCredit ? styles.amountCredit : styles.amountDebit,
                        ]}
                        numberOfLines={1}
                      >
                        {isCredit ? "+" : "−"}ETB {amount}
                      </Text>
                    </View>
                  </View>
                  {!isLast && <View style={styles.separator} />}
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* Pagination Navigation Bar (10 per page controls) */}
        {filteredEntries.length > ITEMS_PER_PAGE && (
          <View style={styles.paginationNav}>
            <TouchableOpacity
              style={[styles.pageBtn, validPage === 1 && styles.pageBtnDisabled]}
              disabled={validPage === 1}
              onPress={() => setCurrentPage((p) => Math.max(1, p - 1))}
            >
              <Text style={[styles.pageBtnText, validPage === 1 && styles.pageBtnTextDisabled]}>
                ← Previous
              </Text>
            </TouchableOpacity>

            <Text style={styles.pageIndicatorText}>
              Page {validPage} of {totalPages}
            </Text>

            <TouchableOpacity
              style={[styles.pageBtn, validPage === totalPages && styles.pageBtnDisabled]}
              disabled={validPage === totalPages}
              onPress={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            >
              <Text style={[styles.pageBtnText, validPage === totalPages && styles.pageBtnTextDisabled]}>
                Next →
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      {/* Transaction Detail Modal */}
      <Modal
        visible={!!selectedTx}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedTx(null)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setSelectedTx(null)}>
          <Pressable style={styles.modalContent} onPress={(e) => e.stopPropagation()}>
            {selectedTx && (() => {
              const isCredit = selectedTx.direction === "C";
              const meta = getTxnMeta(selectedTx.type, isCredit);
              const label = formatTxnTitle(selectedTx.type, selectedTx.counterparty, isCredit);
              const amount = (selectedTx.amount_minor / 100).toLocaleString("en-US", {
                minimumFractionDigits: 2,
              });

              return (
                <View>
                  <View style={styles.modalHeader}>
                    <Text style={styles.modalHeaderTitle}>Transaction Details</Text>
                    <TouchableOpacity onPress={() => setSelectedTx(null)}>
                      <HugeiconsIcon icon={Cancel01Icon} size={22} color="#64748B" />
                    </TouchableOpacity>
                  </View>

                  <View style={styles.modalBody}>
                    <View style={[styles.modalIconBg, { backgroundColor: meta.bg }]}>
                      <HugeiconsIcon icon={meta.icon} size={32} color={meta.color} />
                    </View>

                    <Text style={styles.modalTxLabel}>{label}</Text>
                    <Text style={[styles.modalAmount, isCredit ? styles.amountCredit : styles.amountDebit]}>
                      {isCredit ? "+" : "−"}ETB {amount}
                    </Text>

                    <View style={styles.modalStatusPill}>
                      <HugeiconsIcon icon={CheckmarkCircle02Icon} size={16} color="#059669" />
                      <Text style={styles.modalStatusText}>Completed</Text>
                    </View>

                    <View style={styles.modalDetailsCard}>
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Transaction Type</Text>
                        <Text style={styles.detailVal}>{selectedTx.type || "TRANSFER"}</Text>
                      </View>

                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Direction</Text>
                        <Text style={styles.detailVal}>{isCredit ? "Credit (Inflow)" : "Debit (Outflow)"}</Text>
                      </View>

                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Date & Time</Text>
                        <Text style={styles.detailVal}>
                          {selectedTx.created_at
                            ? new Date(selectedTx.created_at).toLocaleString()
                            : "N/A"}
                        </Text>
                      </View>

                      <View style={[styles.detailRow, { borderBottomWidth: 0 }]}>
                        <Text style={styles.detailLabel}>Transaction ID</Text>
                        <Text
                          style={styles.detailTxId}
                          numberOfLines={1}
                          ellipsizeMode="middle"
                          selectable
                        >
                          {selectedTx.id}
                        </Text>
                      </View>
                    </View>

                    <TouchableOpacity
                      style={styles.closeBtn}
                      onPress={() => setSelectedTx(null)}
                    >
                      <Text style={styles.closeBtnText}>Done</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })()}
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: "#F8FAFC",
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0F172A",
  },
  filterHeaderBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 60,
  },
  statsCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.05)",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.03,
    shadowRadius: 10,
    elevation: 2,
  },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  statCol: {
    flex: 1,
    alignItems: "flex-start",
    paddingHorizontal: 8,
  },
  statDivider: {
    width: 1,
    height: 40,
    backgroundColor: "#E2E8F0",
  },
  statIconBadgeGreen: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#ECFDF5",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  statIconBadgeSlate: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  statLabel: {
    fontSize: 12,
    color: "#64748B",
    fontWeight: "500",
  },
  statValue: {
    fontSize: 16,
    fontWeight: "800",
    marginTop: 2,
  },
  filterScroll: {
    marginBottom: 16,
    marginHorizontal: -20,
  },
  filterContainer: {
    paddingHorizontal: 20,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  filterChipActive: {
    backgroundColor: "#1B4FDE",
    borderColor: "#1B4FDE",
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#64748B",
  },
  filterChipTextActive: {
    color: "#FFFFFF",
  },
  pageMetaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  pageMetaText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#64748B",
  },
  pageBadge: {
    fontSize: 11,
    fontWeight: "700",
    color: "#1B4FDE",
    backgroundColor: "#EFF6FF",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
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
    marginBottom: 20,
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
    marginRight: 12,
    justifyContent: "center",
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: "#0F172A",
    letterSpacing: -0.3,
    marginBottom: 3,
  },
  rowSubtitle: {
    fontSize: 13,
    color: "#64748B",
    fontWeight: "400",
  },
  amountContainer: {
    alignItems: "flex-end",
    justifyContent: "center",
  },
  rowAmount: {
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: -0.4,
  },
  amountCredit: {
    color: "#059669",
  },
  amountDebit: {
    color: "#0F172A",
  },
  separator: {
    height: 1,
    backgroundColor: "#F8FAFC",
    marginLeft: 16 + 42 + 12,
    marginRight: 16,
  },
  paginationNav: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    marginBottom: 20,
  },
  pageBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: "#EFF6FF",
  },
  pageBtnDisabled: {
    backgroundColor: "#F1F5F9",
  },
  pageBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#1B4FDE",
  },
  pageBtnTextDisabled: {
    color: "#94A3B8",
  },
  pageIndicatorText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#0F172A",
  },
  loadingBox: {
    paddingVertical: 60,
    alignItems: "center",
  },
  loadingText: {
    marginTop: 12,
    color: "#64748B",
    fontSize: 14,
  },
  emptyContainer: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    paddingVertical: 48,
    paddingHorizontal: 20,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.05)",
    marginBottom: 20,
  },
  emptyIconBg: {
    width: 64,
    height: 64,
    borderRadius: 32,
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
  emptySub: {
    fontSize: 13,
    color: "#64748B",
    textAlign: "center",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.6)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalContent: {
    width: "100%",
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 5,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  modalHeaderTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0F172A",
  },
  modalBody: {
    alignItems: "center",
  },
  modalIconBg: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  modalTxLabel: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0F172A",
    marginBottom: 4,
  },
  modalAmount: {
    fontSize: 28,
    fontWeight: "800",
    marginBottom: 12,
  },
  modalStatusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#ECFDF5",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    marginBottom: 20,
  },
  modalStatusText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#059669",
  },
  modalDetailsCard: {
    width: "100%",
    backgroundColor: "#F8FAFC",
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  detailLabel: {
    fontSize: 13,
    color: "#64748B",
    fontWeight: "500",
    marginRight: 10,
    flexShrink: 0,
  },
  detailVal: {
    fontSize: 13,
    color: "#0F172A",
    fontWeight: "700",
    flex: 1,
    textAlign: "right",
  },
  detailTxId: {
    flex: 1,
    textAlign: "right",
    fontSize: 11,
    fontWeight: "600",
    color: "#475569",
    marginLeft: 12,
  },
  closeBtn: {
    width: "100%",
    backgroundColor: "#1B4FDE",
    paddingVertical: 14,
    borderRadius: 16,
    alignItems: "center",
  },
  closeBtnText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
});
