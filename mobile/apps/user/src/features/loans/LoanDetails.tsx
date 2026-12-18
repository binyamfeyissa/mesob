/**
 * Loan detail — Kinetik redesign. Same query as before: GET /loans,
 * find by loan_id. Steps Bar paid vs remaining is the loan graph;
 * timeline/calendar use the real created / due / repaid dates only.
 */
import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@mesob/api/client";
import { HugeiconsIcon } from "@hugeicons/react-native";
import {
  Book01Icon, Briefcase02Icon, Calendar01Icon, HeartCheckIcon,
  HistoryIcon, Home01Icon, Wallet01Icon,
} from "@hugeicons/core-free-icons";
import { useKinetikTheme } from "../../../../../src/lib/kinetik/tokens/theme";
import { Countdown } from "../../../../../src/components/kinetik/countdown";
import { Timeline } from "../../../../../src/components/kinetik/timeline";
import { MonthCalendar } from "../../../../../src/components/kinetik/month-calendar";
import { EmptyState } from "../../../../../src/components/kinetik/empty-state";
import { NoticeBar } from "../../../../../src/components/kinetik/notice-bar";
import {
  Card, Header, MesobRow, PageHeader, Screen, StatusPill, TAB_BAR_CLEARANCE,
} from "../../../../../src/components/mesob";
import { useT } from "../../../../../src/i18n";
import {
  Gap, LoanSkeleton, LoanStepsBar, PrimaryButton, SectionLabel, etb, fmtDate,
  isActiveLoan, lifecycleEvents, markedDates, paidMinor, parseDate, purposeLabel,
  statusLabel, statusTone, totalMinor, type Loan,
} from "./shared";

export function LoanDetails({
  loanId, onBack, onViewTransactions, onRepay,
}: {
  loanId: string;
  onBack: () => void;
  onViewTransactions: () => void;
  onRepay: (id: string, out: number) => void;
}) {
  const t = useT();
  const { colors } = useKinetikTheme();
  const [pickedDay, setPickedDay] = useState<Date | null>(null);

  const loansQuery = useQuery({
    queryKey: ["loans"],
    queryFn: () => apiFetch<{ data: Loan[] }>("/loans"),
  });
  const loan = loansQuery.data?.data?.find((l) => l.loan_id === loanId);

  if (loansQuery.isLoading) {
    return (
      <Screen>
        <Header title={t("loans.loanDetails")} onBack={onBack} />
        <LoanSkeleton label={t("loans.loading")} />
      </Screen>
    );
  }

  if (!loan) {
    return (
      <Screen>
        <Header title={t("loans.loanDetails")} onBack={onBack} />
        {loansQuery.isError ? (
          <NoticeBar
            messages={[{
              text: t("loans.loansUnavailable"),
              action: { label: t("loans.retry"), onPress: () => loansQuery.refetch() },
            }]}
          />
        ) : (
          <EmptyState
            title={t("loans.loanNotFound")}
            icon={<HugeiconsIcon icon={Wallet01Icon} size={26} color={colors.azure} strokeWidth={1.7} />}
            action={{ label: t("loans.back"), onPress: onBack }}
          />
        )}
      </Screen>
    );
  }

  const active = isActiveLoan(loan);
  const overdue = loan.status?.toUpperCase() === "OVERDUE";
  const due = parseDate(loan.due_date);

  return (
    <Screen contentStyle={{ paddingBottom: TAB_BAR_CLEARANCE + 20 }}>
      <PageHeader
        title={purposeLabel(t, loan.purpose)}
        subtitle={`${statusLabel(t, loan.status)} · ${t("loans.dueOn", { date: fmtDate(loan.due_date) })}`}
        onBack={onBack}
        backLabel={t("loans.back")}
      />
      <View style={[styles.artwork, { backgroundColor: colors.azureSoft, borderColor: colors.border }]}>
        <HugeiconsIcon
          icon={
            loan.purpose?.toLowerCase() === "education" ? Book01Icon
            : loan.purpose?.toLowerCase() === "emergency" ? HeartCheckIcon
            : loan.purpose?.toLowerCase() === "personal" ? Home01Icon
            : Briefcase02Icon
          }
          size={72} color={colors.azure} strokeWidth={0.8}
        />
      </View>
      <View>
          <Card>
            <View style={styles.rowBetween}>
              <Text style={[styles.cardTitle, { color: colors.text }]}>{t("loans.outstanding")}</Text>
              <StatusPill label={statusLabel(t, loan.status)} tone={statusTone(loan.status)} />
            </View>
            <LoanStepsBar
              t={t}
              paidMinor={paidMinor(loan)}
              remainingMinor={loan.outstanding_minor}
              totalMinor={totalMinor(loan)}
              accessibilityLabel={t("loans.loanDetails")}
            />
            {active && due && due.getTime() > Date.now() ? (
              <View style={{ marginTop: 14 }}>
                <Text style={[styles.muted, { color: colors.textMuted, marginBottom: 8 }]}>
                  {t("loans.nextDue")}
                </Text>
                <Countdown
                  to={due}
                  labels={{
                    days: t("countdown.days"), hours: t("countdown.hours"),
                    minutes: t("countdown.minutes"), seconds: t("countdown.seconds"),
                  }}
                  liveLabel={t("countdown.dueNow")}
                  accessibilityLabel={t("loans.nextDue")}
                />
              </View>
            ) : null}
          </Card>

          <SectionLabel>{t("loans.details")}</SectionLabel>
          <View style={{ gap: 10 }}>
            <MesobRow icon={Wallet01Icon} title={t("loans.principal")} trailing={<Text style={[styles.value, { color: colors.text }]}>{etb(loan.principal_minor)}</Text>} />
            <MesobRow icon={Wallet01Icon} title={t("loans.fee")} trailing={<Text style={[styles.value, { color: colors.text }]}>{etb(loan.fee_minor)}</Text>} />
            <MesobRow icon={Wallet01Icon} title={t("loans.totalRepayment")} trailing={<Text style={[styles.value, { color: colors.text }]}>{etb(totalMinor(loan))}</Text>} />
            <MesobRow icon={Calendar01Icon} title={t("loans.createdOn")} trailing={<Text style={[styles.value, { color: colors.text }]}>{fmtDate(loan.created_at)}</Text>} />
            <MesobRow icon={Calendar01Icon} title={t("loans.dueDate")} trailing={<Text style={[styles.value, { color: overdue ? colors.danger : colors.text }]}>{fmtDate(loan.due_date)}</Text>} />
            {loan.repaid_at ? (
              <MesobRow icon={Calendar01Icon} title={t("loans.repaidOn")} trailing={<Text style={[styles.value, { color: colors.text }]}>{fmtDate(loan.repaid_at)}</Text>} />
            ) : null}
          </View>

          <SectionLabel>{t("loans.lifecycle")}</SectionLabel>
          <Card>
            <Timeline events={lifecycleEvents(t, loan)} />
          </Card>

          <SectionLabel>{t("loans.repaymentDate")}</SectionLabel>
          <Card>
            <MonthCalendar
              value={pickedDay ?? due}
              onChange={setPickedDay}
              marked={markedDates(loan)}
              initialMonth={due ?? undefined}
              monthNames={t("loans.months").split(",")}
              dayNames={t("loans.weekdays").split(",")}
            />
          </Card>

          <Gap h={20} />
          <MesobRow icon={HistoryIcon} title={t("loans.viewTransactions")} onPress={onViewTransactions} />
          {active ? (
            <>
              <Gap h={14} />
              <PrimaryButton
                label={t("loans.makeRepayment")}
                danger={overdue}
                onPress={() => onRepay(loan.loan_id, loan.outstanding_minor)}
              />
            </>
          ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  artwork: {
    height: 120, borderRadius: 24, borderWidth: 1, marginBottom: 16,
    alignItems: "flex-end", justifyContent: "center", paddingHorizontal: 24, opacity: 0.9,
  },
  cardTitle: { fontSize: 17, fontWeight: "800", flex: 1 },
  muted: { fontSize: 13, textAlign: "center" },
  rowBetween: { flexDirection: "row", alignItems: "center", gap: 10 },
  value: { fontSize: 15, fontWeight: "700" },
});
