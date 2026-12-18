/**
 * Loan history — Kinetik redesign. Same query as before: GET /loans.
 * SegmentBar filter (all / active / past); every status is shown —
 * the old screen silently hid DECLINED / DEFAULTED loans. Each loan is a
 * LoanHistoryCard (purpose medallion, principal, status, paid-share track).
 */
import React, { useMemo, useState } from "react";
import { RefreshControl, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@mesob/api/client";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { HistoryIcon } from "@hugeicons/core-free-icons";
import { useKinetikTheme } from "../../../../../src/lib/kinetik/tokens/theme";
import { SegmentBar } from "../../../../../src/components/kinetik/segment-bar";
import { EmptyState } from "../../../../../src/components/kinetik/empty-state";
import { NoticeBar } from "../../../../../src/components/kinetik/notice-bar";
import { Header, Screen } from "../../../../../src/components/mesob";
import { useT } from "../../../../../src/i18n";
import {
  Gap, LoanHistoryCard, LoanSkeleton, isActiveLoan, type Loan,
} from "./shared";

type Filter = "all" | "active" | "past";

export function LoanHistory({
  onBack, onSelectLoan,
}: {
  onBack: () => void;
  onSelectLoan: (id: string) => void;
}) {
  const t = useT();
  const { colors } = useKinetikTheme();
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");

  const loansQuery = useQuery({
    queryKey: ["loans"],
    queryFn: () => apiFetch<{ data: Loan[] }>("/loans"),
  });
  const loans = useMemo(() => loansQuery.data?.data ?? [], [loansQuery.data]);
  const shown = loans.filter((l) =>
    filter === "all" ? true : filter === "active" ? isActiveLoan(l) : !isActiveLoan(l),
  );

  const refresh = async () => {
    setRefreshing(true);
    try {
      await loansQuery.refetch();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <Screen
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.azure} />
      }
    >
      <Header title={t("loans.myLoans")} onBack={onBack} />

      {loansQuery.isLoading ? (
        <LoanSkeleton label={t("loans.loading")} />
      ) : loansQuery.isError ? (
        <NoticeBar
          messages={[{
            text: t("loans.loansUnavailable"),
            action: { label: t("loans.retry"), onPress: () => loansQuery.refetch() },
          }]}
        />
      ) : loans.length === 0 ? (
        <EmptyState
          title={t("loans.noLoans")}
          description={t("loans.noLoansText")}
          icon={<HugeiconsIcon icon={HistoryIcon} size={26} color={colors.azure} strokeWidth={1.7} />}
        />
      ) : (
        <>
          <SegmentBar
            options={[
              { value: "all", label: t("loans.allLoans") },
              { value: "active", label: t("loans.activeLoans") },
              { value: "past", label: t("loans.pastLoans") },
            ]}
            value={filter}
            onChange={setFilter}
            label={t("loans.myLoans")}
          />
          <Gap h={16} />
          {shown.length === 0 ? (
            <EmptyState title={t("loans.noLoans")} description={t("loans.noLoansText")} />
          ) : (
            <View style={{ gap: 12 }}>
              {shown.map((loan) => (
                <LoanHistoryCard
                  key={loan.loan_id}
                  t={t}
                  loan={loan}
                  onPress={() => onSelectLoan(loan.loan_id)}
                />
              ))}
            </View>
          )}
        </>
      )}
    </Screen>
  );
}
