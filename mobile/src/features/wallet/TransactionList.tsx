import React from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useQuery } from "@tanstack/react-query";
import { HugeiconsIcon } from "@hugeicons/react-native";

import {
  ArrowDownRight01Icon,
  ArrowUpRight01Icon,
  Briefcase02Icon,
  Coins01Icon,
  Invoice01Icon,
  Shield01Icon,
  Wallet01Icon,
} from "@hugeicons/core-free-icons";

import { apiFetch } from "../../api/client";
import { useAuthStore } from "../../lib/authStore";

/* ================================================================
   TYPES
   ================================================================ */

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

interface TransactionListProps {
  limit?: number;
  onPressItem?: (item: Entry) => void;
  compact?: boolean;
}

/* ================================================================
   DATE
   ================================================================ */

function formatDate(
  iso: string
): string {
  if (!iso) return "Recent";

  const d = new Date(iso);
  const now = new Date();

  const isToday =
    d.toDateString() ===
    now.toDateString();

  if (isToday) {
    return `Today, ${d.toLocaleTimeString(
      "en-US",
      {
        hour: "numeric",
        minute: "2-digit",
      }
    )}`;
  }

  const monthNames = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];

  return `${monthNames[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

/* ================================================================
   TITLE
   ================================================================ */

export function formatTxnTitle(
  type?: string,
  counterparty?: string,
  isCredit?: boolean
): string {
  if (counterparty) {
    return counterparty;
  }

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
      return isCredit
        ? "Money Received"
        : "Money Transfer";

    default:
      return isCredit
        ? "Money Received"
        : "Money Sent";
  }
}

/* ================================================================
   TRANSACTION METADATA
   ================================================================ */

export function getTxnMeta(
  type?: string,
  isCredit?: boolean
) {
  switch (type) {
    case "LOAN_REPAYMENT":
    case "LOAN_DISBURSEMENT":
      return {
        icon: Briefcase02Icon,
        bg: "#E8F2FF",
        color: "#1D5ED8",
        tag: "Loan",
      };

    case "IQUB_CONTRIBUTION":
      return {
        icon: Coins01Icon,
        bg: "#E8F2FF",
        color: "#1D5ED8",
        tag: "Iqub",
      };

    case "IDDIR_PAYMENT":
      return {
        icon: Shield01Icon,
        bg: "#FFF3D8",
        color: "#D18A00",
        tag: "Iddir",
      };

    case "CASH_IN":
    case "CASH_OUT":
      return {
        icon: Wallet01Icon,
        bg: "#EAF3FF",
        color: "#1769E8",
        tag: "Agent",
      };

    case "MERCHANT_PAYMENT":
    case "BILL_PAYMENT":
      return {
        icon: Invoice01Icon,
        bg: "#EEF1F6",
        color: "#4A5870",
        tag: "Payment",
      };

    default:
      if (isCredit) {
        return {
          icon: ArrowDownRight01Icon,
          bg: "#E6F8F2",
          color: "#05A579",
          tag: "Received",
        };
      }

      return {
        icon: ArrowUpRight01Icon,
        bg: "#EAF3FF",
        color: "#1769E8",
        tag: "Sent",
      };
  }
}

/* ================================================================
   COMPONENT
   ================================================================ */

export function TransactionList({
  limit = 3,
  onPressItem,
  compact = false,
}: TransactionListProps) {
  const user = useAuthStore(
    (s) => s.user
  );

  const accountId =
    user?.walletAccountId ?? "";

  const { data, isLoading } =
    useQuery<EntriesResponse>({
      queryKey: [
        "entries",
        accountId,
        limit,
      ],

      queryFn: () =>
        apiFetch(
          `/ledger/accounts/${accountId}/entries?limit=${limit}`
        ),

      enabled: !!accountId,
    });

  /*
    Hard cap at three for the home screen.

    Even if a caller accidentally passes 20,
    the dashboard never grows vertically.
  */
  const entries = (
    data?.data ?? []
  ).slice(0, 3);

  /* ==============================================================
     LOADING
     ============================================================== */

  if (isLoading) {
    return (
      <View
        style={[
          styles.container,
          compact && styles.containerCompact,
        ]}
      >
        {[0, 1, 2].map((item) => (
          <View
            key={item}
            style={[
              styles.skeletonRow,
              compact &&
              styles.skeletonRowCompact,
            ]}
          >
            <View
              style={[
                styles.skeletonIcon,
                compact &&
                styles.skeletonIconCompact,
              ]}
            />

            <View style={styles.skeletonContent}>
              <View
                style={
                  styles.skeletonTitle
                }
              />

              <View
                style={
                  styles.skeletonSubtitle
                }
              />
            </View>

            <View
              style={
                styles.skeletonAmount
              }
            />
          </View>
        ))}
      </View>
    );
  }

  /* ==============================================================
     EMPTY
     ============================================================== */

  if (entries.length === 0) {
    return (
      <View
        style={[
          styles.empty,
          compact && styles.emptyCompact,
        ]}
      >
        <View style={styles.emptyIcon}>
          <HugeiconsIcon
            icon={Wallet01Icon}
            size={20}
            color="#94A3B8"
          />
        </View>

        <View>
          <Text style={styles.emptyTitle}>
            No transactions yet
          </Text>

          <Text style={styles.emptyText}>
            Your wallet activity will appear here.
          </Text>
        </View>
      </View>
    );
  }

  /* ==============================================================
     TRANSACTIONS
     ============================================================== */

  return (
    <View
      style={[
        styles.container,
        compact && styles.containerCompact,
      ]}
    >
      {entries.map((item, index) => {
        const isCredit =
          item.direction === "C";

        const amount = (
          item.amount_minor / 100
        ).toLocaleString("en-US", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        });

        const label =
          formatTxnTitle(
            item.type,
            item.counterparty,
            isCredit
          );

        const meta = getTxnMeta(
          item.type,
          isCredit
        );

        const isLast =
          index === entries.length - 1;

        return (
          <TouchableOpacity
            key={
              item.id ||
              index.toString()
            }
            activeOpacity={
              onPressItem ? 0.7 : 1
            }
            disabled={!onPressItem}
            onPress={() =>
              onPressItem?.(item)
            }
          >
            <View
              style={[
                styles.row,
                compact &&
                styles.rowCompact,
              ]}
            >
              {/* Icon */}
              <View
                style={[
                  styles.iconCircle,
                  {
                    backgroundColor:
                      meta.bg,
                  },
                  compact &&
                  styles.iconCircleCompact,
                ]}
              >
                <HugeiconsIcon
                  icon={meta.icon}
                  size={
                    compact ? 18 : 20
                  }
                  color={meta.color}
                  strokeWidth={1.9}
                />
              </View>

              {/* Text */}
              <View
                style={[
                  styles.rowMeta,
                  compact &&
                  styles.rowMetaCompact,
                ]}
              >
                <Text
                  numberOfLines={1}
                  ellipsizeMode="tail"
                  style={[
                    styles.rowTitle,
                    compact &&
                    styles.rowTitleCompact,
                  ]}
                >
                  {label}
                </Text>

                <Text
                  numberOfLines={1}
                  style={[
                    styles.rowSubtitle,
                    compact &&
                    styles.rowSubtitleCompact,
                  ]}
                >
                  {formatDate(
                    item.created_at
                  )}
                  {"  "}•{"  "}
                  {meta.tag}
                </Text>
              </View>

              {/* Amount */}
              <View
                style={styles.amountContainer}
              >
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.7}
                  style={[
                    styles.amount,
                    isCredit
                      ? styles.amountCredit
                      : styles.amountDebit,

                    compact &&
                    styles.amountCompact,
                  ]}
                >
                  {isCredit ? "+" : "−"}
                  ETB {amount}
                </Text>
              </View>
            </View>

            {!isLast && (
              <View
                style={styles.separator}
              />
            )}
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

/* ================================================================
   STYLES
   ================================================================ */

const styles = StyleSheet.create({
  container: {
    backgroundColor: "#FFFFFF",
    borderRadius: 23,
    borderWidth: 1,
    borderColor: "#E9EEF5",
    overflow: "hidden",
  },

  containerCompact: {
    borderRadius: 19,
  },

  row: {
    minHeight: 67,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 15,
  },

  rowCompact: {
    minHeight: 57,
    paddingHorizontal: 13,
  },

  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 13,
  },

  iconCircleCompact: {
    width: 37,
    height: 37,
    borderRadius: 19,
    marginRight: 10,
  },

  rowMeta: {
    flex: 1,
    minWidth: 0,
    marginRight: 8,
  },

  rowMetaCompact: {
    marginRight: 5,
  },

  rowTitle: {
    color: "#111B39",
    fontSize: 14,
    lineHeight: 18,
    fontWeight: "800",
    letterSpacing: -0.25,
  },

  rowTitleCompact: {
    fontSize: 13,
    lineHeight: 16,
  },

  rowSubtitle: {
    color: "#66738C",
    fontSize: 11,
    lineHeight: 15,
    marginTop: 2,
  },

  rowSubtitleCompact: {
    fontSize: 10,
    lineHeight: 13,
  },

  amountContainer: {
    maxWidth: "40%",
    alignItems: "flex-end",
    justifyContent: "center",
  },

  amount: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "800",
    letterSpacing: -0.3,
  },

  amountCompact: {
    fontSize: 11.5,
    lineHeight: 15,
  },

  amountCredit: {
    color: "#08A77A",
  },

  amountDebit: {
    color: "#101B39",
  },

  separator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: "#E9EEF5",
    marginLeft: 72,
    marginRight: 15,
  },

  /* ==============================================================
     LOADING
     ============================================================== */

  skeletonRow: {
    height: 67,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 15,
  },

  skeletonRowCompact: {
    height: 57,
  },

  skeletonIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#EEF2F7",
    marginRight: 13,
  },

  skeletonIconCompact: {
    width: 37,
    height: 37,
    borderRadius: 19,
    marginRight: 10,
  },

  skeletonContent: {
    flex: 1,
    gap: 7,
  },

  skeletonTitle: {
    width: "54%",
    height: 11,
    borderRadius: 5,
    backgroundColor: "#EEF2F7",
  },

  skeletonSubtitle: {
    width: "34%",
    height: 8,
    borderRadius: 4,
    backgroundColor: "#F3F5F8",
  },

  skeletonAmount: {
    width: 72,
    height: 11,
    borderRadius: 5,
    backgroundColor: "#EEF2F7",
  },

  /* ==============================================================
     EMPTY
     ============================================================== */

  empty: {
    minHeight: 90,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingHorizontal: 20,
  },

  emptyCompact: {
    minHeight: 75,
  },

  emptyIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#F2F5F9",
    alignItems: "center",
    justifyContent: "center",
  },

  emptyTitle: {
    color: "#17213A",
    fontSize: 13,
    fontWeight: "800",
  },

  emptyText: {
    color: "#718096",
    fontSize: 10,
    marginTop: 2,
  },
});