/**
 * Loan detail — Kinetik redesign. Same query as before: GET /loans,
 * find by loan_id. Donut paid vs remaining replaces the old progress bar;
 * timeline/calendar use the real created / due / repaid dates only.
 */
import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@mesob/api/client";
import { HugeiconsIcon } from "@hugeicons/react-native";
import {
  ArrowLeft01Icon, Book01Icon, Briefcase02Icon, Calendar01Icon, HeartCheckIcon,
  HistoryIcon, Home01Icon, Wallet01Icon,
} from "@hugeicons/core-free-icons";
import { useKinetikTheme } from "../../../../../src/lib/kinetik/tokens/theme";
import { ParallaxHeader } from "../../../../../src/components/kinetik/parallax-header";
import { DonutChart } from "../../../../../src/components/kinetik/donut-chart";
import { Countdown } from "../../../../../src/components/kinetik/countdown";
import { Timeline } from "../../../../../src/components/kinetik/timeline";
import { MonthCalendar } from "../../../../../src/components/kinetik/month-calendar";
import { EmptyState } from "../../../../../src/components/kinetik/empty-state";
import { NoticeBar } from "../../../../../src/components/kinetik/notice-bar";
import {
  Card, Header, MesobRow, Screen, StatusPill, TAB_BAR_CLEARANCE,
} from "../../../../../src/components/mesob";
import { useT } from "../../../../../src/i18n";
import {
  Gap, LoanSkeleton, PrimaryButton, SectionLabel, etb, fmtDate, isActiveLoan,
  lifecycleEvents, markedDates, paidMinor, parseDate, purposeLabel, statusLabel,
  statusTone, totalMinor, type Loan,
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
  const insets = useSafeAreaInsets();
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
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ParallaxHeader
        title={purposeLabel(t, loan.purpose)}
        subtitle={`${statusLabel(t, loan.status)} · ${t("loans.dueOn", { date: fmtDate(loan.due_date) })}`}
        headerHeight={250}
        header={
          <View style={[styles.artwork, { backgroundColor: colors.azureSoft }]}>
            <HugeiconsIcon
              icon={
                loan.purpose?.toLowerCase() === "education" ? Book01Icon
                : loan.purpose?.toLowerCase() === "emergency" ? HeartCheckIcon
                : loan.purpose?.toLowerCase() === "personal" ? Home01Icon
                : Briefcase02Icon
              }
              size={120} color={colors.azure} strokeWidth={0.8}
            />
          </View>
        }
        contentContainerStyle={{ paddingBottom: TAB_BAR_CLEARANCE }}
      >
        <View style={{ paddingHorizontal: 20, paddingTop: 20 }}>
          <Card>
            <View style={styles.rowBetween}>
              <Text style={[styles.cardTitle, { color: colors.text }]}>{t("loans.outstanding")}</Text>
              <StatusPill label={statusLabel(t, loan.status)} tone={statusTone(loan.status)} />
            </View>
            <DonutChart
              data={[
                { label: t("loans.paid"), value: paidMinor(loan), color: colors.success },
                {
                  label: t("loans.remaining"), value: loan.outstanding_minor,
                  color: overdue ? colors.danger : colors.azure,
                },
              ]}
              centerLabel={t("loans.outstanding")}
              formatValue={(v) => etb(v)}
              accessibilityLabel={t("loans.loanDetails")}
              style={{ alignSelf: "center", marginTop: 8 }}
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
      </ParallaxHeader>

      <Pressable
        onPress={onBack}
        accessibilityRole="button"
        accessibilityLabel={t("loans.back")}
        style={[
          styles.backBtn,
          {
            top: insets.top + 8,
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
        ]}
      >
        <HugeiconsIcon icon={ArrowLeft01Icon} size={20} color={colors.text} strokeWidth={1.8} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  artwork: { flex: 1, alignItems: "flex-end", justifyContent: "flex-start", padding: 24, opacity: 0.9 },
  backBtn: {
    position: "absolute", left: 16, width: 44, height: 44, borderRadius: 22,
    alignItems: "center", justifyContent: "center", borderWidth: 1,
  },
  cardTitle: { fontSize: 17, fontWeight: "800", flex: 1 },
  muted: { fontSize: 13, textAlign: "center" },
  rowBetween: { flexDirection: "row", alignItems: "center", gap: 10 },
  value: { fontSize: 15, fontWeight: "700" },
});
