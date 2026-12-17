/**
 * Loan history — Kinetik redesign. Same query as before: GET /loans.
 * SegmentBar filter (all / active / past); every status is shown —
 * the old screen silently hid DECLINED / DEFAULTED loans.
 */
import React, { useMemo, useState } from "react";
import { RefreshControl, StyleSheet, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@mesob/api/client";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { Briefcase02Icon, HistoryIcon } from "@hugeicons/core-free-icons";
import { useKinetikTheme } from "../../../../../src/lib/kinetik/tokens/theme";
import { SegmentBar } from "../../../../../src/components/kinetik/segment-bar";
import { SwipeRow } from "../../../../../src/components/kinetik/swipe-row";
import { EmptyState } from "../../../../../src/components/kinetik/empty-state";
import { NoticeBar } from "../../../../../src/components/kinetik/notice-bar";
import { Header, MesobRow, Screen, StatusPill } from "../../../../../src/components/mesob";
import { useT } from "../../../../../src/i18n";
import {
  Gap, LoanSkeleton, etb, fmtDate, isActiveLoan, purposeLabel, statusLabel,
  statusTone, type Loan,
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
            <View style={{ gap: 10 }}>
              {shown.map((loan) => (
                <SwipeRow
                  key={loan.loan_id}
                  accessibilityLabel={`${purposeLabel(t, loan.purpose)} ${etb(loan.principal_minor)}`}
                  trailing={[{
                    key: "details",
                    label: t("loans.details"),
                    tone: "azure",
                    onPress: () => onSelectLoan(loan.loan_id),
                  }]}
                >
                  <MesobRow
                    icon={Briefcase02Icon}
                    title={purposeLabel(t, loan.purpose)}
                    subtitle={`${etb(loan.principal_minor)} · ${t("loans.dueOn", { date: fmtDate(loan.due_date) })}`}
                    onPress={() => onSelectLoan(loan.loan_id)}
                    trailing={
                      <View style={styles.trailing}>
                        <StatusPill label={statusLabel(t, loan.status)} tone={statusTone(loan.status)} />
                        {isActiveLoan(loan) ? (
                          <Text style={[styles.outstanding, { color: colors.textMuted }]}>
                            {etb(loan.outstanding_minor)}
                          </Text>
                        ) : null}
                      </View>
                    }
                  />
                </SwipeRow>
              ))}
            </View>
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  trailing: { alignItems: "flex-end", gap: 5 },
  outstanding: { fontSize: 12.5, fontWeight: "700" },
});
