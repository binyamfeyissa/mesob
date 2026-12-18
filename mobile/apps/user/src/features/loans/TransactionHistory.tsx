/**
 * Loan transactions — Kinetik Timeline. Same query as before:
 * GET /loans/:id/transactions. The Go LoanTransaction struct has no json
 * tags, so the wire keys are Type / AmountMinor / CreatedAt (the old UI
 * read id / amount_minor / created_at and rendered blanks); both shapes
 * are accepted here.
 */
import React from "react";
import { RefreshControl } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@mesob/api/client";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { HistoryIcon } from "@hugeicons/core-free-icons";
import { useKinetikTheme } from "../../../../../src/lib/kinetik/tokens/theme";
import { Timeline } from "../../../../../src/components/kinetik/timeline";
import { EmptyState } from "../../../../../src/components/kinetik/empty-state";
import { NoticeBar } from "../../../../../src/components/kinetik/notice-bar";
import { Card, Header, Screen } from "../../../../../src/components/mesob";
import { useT } from "../../../../../src/i18n";
import { LoanSkeleton, etb, fmtDate } from "./shared";
import { transactionParams } from "../../../../../src/features/wallet/TransactionList";

interface RawTransaction {
  id?: string;
  type?: string;
  Type?: string;
  amount_minor?: number;
  AmountMinor?: number;
  created_at?: string;
  CreatedAt?: string;
  TransactionID?: string | null;
}

export function TransactionHistory({
  loanId, onBack,
}: {
  loanId: string;
  onBack: () => void;
}) {
  const t = useT();
  const router = useRouter();
  const { colors } = useKinetikTheme();

  const txQuery = useQuery({
    queryKey: ["loan-transactions", loanId],
    queryFn: () => apiFetch<{ data: RawTransaction[] }>(`/loans/${loanId}/transactions`),
  });
  const txns = txQuery.data?.data ?? [];

  return (
    <Screen
      refreshControl={
        <RefreshControl
          refreshing={txQuery.isRefetching}
          onRefresh={() => txQuery.refetch()}
          tintColor={colors.azure}
        />
      }
    >
      <Header title={t("loans.transactions")} onBack={onBack} />

      {txQuery.isLoading ? (
        <LoanSkeleton label={t("loans.loading")} />
      ) : txQuery.isError ? (
        <NoticeBar
          messages={[{
            text: t("loans.loansUnavailable"),
            action: { label: t("loans.retry"), onPress: () => txQuery.refetch() },
          }]}
        />
      ) : txns.length === 0 ? (
        <EmptyState
          title={t("loans.noTransactions")}
          description={t("loans.noTransactionsText")}
          icon={<HugeiconsIcon icon={HistoryIcon} size={26} color={colors.azure} strokeWidth={1.7} />}
        />
      ) : (
        <Card>
          <Timeline
            events={txns.map((tx, i) => {
              const type = (tx.type ?? tx.Type ?? "").toUpperCase();
              const amount = tx.amount_minor ?? tx.AmountMinor ?? 0;
              const at = tx.created_at ?? tx.CreatedAt;
              const disbursement = type === "DISBURSEMENT";
              return {
                key: tx.id ?? tx.TransactionID ?? `${type}-${at ?? i}-${i}`,
                title: `${disbursement ? t("loans.disbursement") : t("loans.repayment")}  ·  ${etb(amount)}`,
                time: fmtDate(at),
                state: "done" as const,
                onPress: () => router.push({
                  pathname: "/transaction",
                  params: transactionParams({
                    id: tx.id ?? tx.TransactionID ?? "",
                    direction: disbursement ? "C" : "D",
                    amount_minor: amount,
                    type: disbursement ? "LOAN_DISBURSEMENT" : "LOAN_REPAYMENT",
                    created_at: at ?? "",
                  }),
                } as any),
              };
            })}
          />
        </Card>
      )}
    </Screen>
  );
}
