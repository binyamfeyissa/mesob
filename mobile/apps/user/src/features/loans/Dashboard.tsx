/**
 * Loans dashboard — Kinetik redesign. Same queries as before:
 * GET /loans/eligibility, GET /loans. Score scale is the real 0–1000
 * scorecard; score 0 / UNSCORED / error shows an honest empty state,
 * never an invented score. Factor impact arrives as a fraction of 1000
 * (scorecard contribution), shown as points.
 */
import React, { useMemo, useState } from "react";
import { RefreshControl, StyleSheet, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@mesob/api/client";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react-native";
import {
  Alert01Icon, CheckmarkCircle02Icon, HistoryIcon, Home01Icon,
  Time02Icon, Wallet01Icon,
} from "@hugeicons/core-free-icons";
import { useKinetikTheme } from "../../../../../src/lib/kinetik/tokens/theme";
import { CreditScore } from "../../../../../src/components/kinetik/credit-score";
import { DonutChart } from "../../../../../src/components/kinetik/donut-chart";
import { Countdown } from "../../../../../src/components/kinetik/countdown";
import { Timeline } from "../../../../../src/components/kinetik/timeline";
import { MonthCalendar } from "../../../../../src/components/kinetik/month-calendar";
import { EmptyState } from "../../../../../src/components/kinetik/empty-state";
import { NoticeBar } from "../../../../../src/components/kinetik/notice-bar";
import {
  Card, Header, MesobRow, Screen, StatusPill,
} from "../../../../../src/components/mesob";
import { useT } from "../../../../../src/i18n";
import {
  Gap, LoanSkeleton, PrimaryButton, SectionLabel, etb, fmtDate, isActiveLoan,
  lifecycleEvents, markedDates, paidMinor, parseDate, purposeLabel, statusLabel,
  statusTone, totalMinor, type Eligibility, type Loan, type T,
} from "./shared";

interface DashboardProps {
  onApply: () => void;
  onViewHistory: () => void;
  onRepay: (id: string, outstandingMinor: number) => void;
  onViewLoanDetails?: (id: string) => void;
}

function factorMeta(t: T, feature: string): { label: string; icon: IconSvgElement } {
  const f = feature.toLowerCase();
  if (f.includes("iqub") || f.includes("punctuality")) return { label: t("loans.factorIqub"), icon: Home01Icon };
  if (f.includes("tenure") || f.includes("months_active")) return { label: t("loans.factorTenure"), icon: Time02Icon };
  if (f.includes("saving") || f.includes("velocity") || f.includes("balance")) return { label: t("loans.factorSavings"), icon: Wallet01Icon };
  if (f.includes("repaid")) return { label: t("loans.factorRepaid"), icon: CheckmarkCircle02Icon };
  if (f.includes("default")) return { label: t("loans.factorDefault"), icon: Alert01Icon };
  return { label: feature.replace(/_/g, " "), icon: CheckmarkCircle02Icon };
}

export function Dashboard({ onApply, onViewHistory, onRepay, onViewLoanDetails }: DashboardProps) {
  const t = useT();
  const { colors } = useKinetikTheme();
  const [refreshing, setRefreshing] = useState(false);
  const [pickedDay, setPickedDay] = useState<Date | null>(null);

  const eligibility = useQuery({
    queryKey: ["loan-eligibility"],
    queryFn: () => apiFetch<{ data: Eligibility }>("/loans/eligibility"),
    retry: false,
  });
  const loansQuery = useQuery({
    queryKey: ["loans"],
    queryFn: () => apiFetch<{ data: Loan[] }>("/loans"),
  });

  const info = eligibility.data?.data;
  const loans = useMemo(() => loansQuery.data?.data ?? [], [loansQuery.data]);
  const activeLoan = useMemo(() => loans.find(isActiveLoan), [loans]);
  const overdue = activeLoan?.status?.toUpperCase() === "OVERDUE";
  const hasScore = !!info && !eligibility.isError && info.score > 0;
  const canApply = !eligibility.isError && !!info?.eligible && !activeLoan;

  const errMsg = eligibility.isError ? (eligibility.error as Error)?.message ?? "" : "";
  const historyError = errMsg.toLowerCase().includes("history");

  const refresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([eligibility.refetch(), loansQuery.refetch()]);
    } finally {
      setRefreshing(false);
    }
  };

  const due = parseDate(activeLoan?.due_date);

  return (
    <Screen
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.azure} />
      }
    >
      <Header title={t("loans.title")} subtitle={t("loans.subtitle")} />

      {eligibility.isLoading || loansQuery.isLoading ? (
        <LoanSkeleton label={t("loans.loading")} />
      ) : (
        <>
          {eligibility.isError ? (
            <>
              <NoticeBar
                messages={[{
                  text: historyError ? t("loans.historyBuildingTitle") : t("loans.creditUnavailableTitle"),
                  action: { label: t("loans.retry"), onPress: () => eligibility.refetch() },
                }]}
                leading={<HugeiconsIcon icon={Alert01Icon} size={18} color={colors.warning} strokeWidth={1.8} />}
              />
              <Gap />
            </>
          ) : null}
          {loansQuery.isError ? (
            <>
              <NoticeBar
                messages={[{
                  text: t("loans.loansUnavailable"),
                  action: { label: t("loans.retry"), onPress: () => loansQuery.refetch() },
                }]}
              />
              <Gap />
            </>
          ) : null}

          {hasScore ? (
            <CreditScore
              score={info.score}
              min={0}
              max={1000}
              title={t("loans.creditScore")}
              emptyHint={t("loans.noScoreText")}
              sentencePrefix={t("loans.scoreSentence")}
              scaleLabel={t("loans.scoreScale")}
            />
          ) : (
            <Card>
              <EmptyState
                title={t("loans.noScoreTitle")}
                description={historyError ? t("loans.historyBuildingText") : t("loans.noScoreText")}
                icon={<HugeiconsIcon icon={Wallet01Icon} size={26} color={colors.azure} strokeWidth={1.7} />}
              />
            </Card>
          )}

          <Gap />
          {/* Borrowing power as two stat tiles, not a settings list. */}
          <View style={styles.tiles}>
            <View style={[styles.tile, { backgroundColor: colors.azureSoft, borderColor: colors.border }]}>
              <Text style={[styles.tileLabel, { color: colors.textMuted }]}>
                {t("loans.borrowingPower")}
              </Text>
              <Text style={[styles.tileValue, { color: colors.text }]} numberOfLines={1} adjustsFontSizeToFit>
                {etb(info?.ceiling_minor ?? 0)}
              </Text>
              <Text style={[styles.tileSub, { color: colors.textMuted }]}>
                {t("loans.borrowingPowerText")}
              </Text>
            </View>
            <View style={[styles.tile, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.tileLabel, { color: colors.textMuted }]}>{t("loans.tier")}</Text>
              <Text style={[styles.tileValue, { color: colors.text }]} numberOfLines={1} adjustsFontSizeToFit>
                {info?.tier && info.tier !== "UNSCORED" ? info.tier : "—"}
              </Text>
              <StatusPill
                label={info?.eligible ? t("loans.eligible") : t("loans.notEligible")}
                tone={info?.eligible ? "success" : "warning"}
              />
            </View>
          </View>

          {activeLoan ? (
            <>
              <SectionLabel>{overdue ? t("loans.paymentRequired") : t("loans.currentLoan")}</SectionLabel>
              <Card>
                <View style={styles.rowBetween}>
                  <Text style={[styles.cardTitle, { color: colors.text }]}>
                    {purposeLabel(t, activeLoan.purpose)}
                  </Text>
                  <StatusPill label={statusLabel(t, activeLoan.status)} tone={statusTone(activeLoan.status)} />
                </View>
                <DonutChart
                  data={[
                    { label: t("loans.paid"), value: paidMinor(activeLoan), color: colors.success },
                    {
                      label: t("loans.remaining"), value: activeLoan.outstanding_minor,
                      color: overdue ? colors.danger : colors.azure,
                    },
                  ]}
                  centerLabel={t("loans.outstanding")}
                  formatValue={(v) => etb(v)}
                  accessibilityLabel={t("loans.currentLoan")}
                  style={{ alignSelf: "center", marginTop: 8 }}
                />
                <Text style={[styles.muted, { color: overdue ? colors.danger : colors.textMuted }]}>
                  {overdue
                    ? t("loans.wasDueOn", { date: fmtDate(activeLoan.due_date) })
                    : t("loans.dueOn", { date: fmtDate(activeLoan.due_date) })}
                  {"  ·  "}{t("loans.totalRepayment")} {etb(totalMinor(activeLoan))}
                </Text>
                {due && due.getTime() > Date.now() ? (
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
                <Gap h={16} />
                <PrimaryButton
                  label={overdue ? t("loans.repayOverdue") : t("loans.repay")}
                  danger={overdue}
                  onPress={() => onRepay(activeLoan.loan_id, activeLoan.outstanding_minor)}
                />
                <Gap h={10} />
                <MesobRow
                  icon={HistoryIcon}
                  title={t("loans.details")}
                  onPress={() => onViewLoanDetails?.(activeLoan.loan_id)}
                />
              </Card>

              <SectionLabel>{t("loans.lifecycle")}</SectionLabel>
              <Card>
                <Timeline events={lifecycleEvents(t, activeLoan)} />
              </Card>

              <SectionLabel>{t("loans.repaymentDate")}</SectionLabel>
              <Card>
                <MonthCalendar
                  value={pickedDay ?? due}
                  onChange={setPickedDay}
                  marked={markedDates(activeLoan)}
                  initialMonth={due ?? undefined}
                  monthNames={t("loans.months").split(",")}
                  dayNames={t("loans.weekdays").split(",")}
                />
              </Card>
            </>
          ) : null}

          {hasScore && info.factors?.length ? (
            <>
              <SectionLabel>{t("loans.factorsTitle")}</SectionLabel>
              <Text style={[styles.muted, { color: colors.textMuted, marginBottom: 12, marginTop: -6 }]}>
                {t("loans.factorsSubtitle", { score: info.score })}
              </Text>
              <View style={{ gap: 10 }}>
                {info.factors.map((factor, i) => {
                  const meta = factorMeta(t, factor.feature);
                  const points = Math.round(factor.impact * 1000);
                  return (
                    <MesobRow
                      key={`${factor.feature}-${i}`}
                      icon={meta.icon}
                      title={meta.label}
                      trailing={
                        <Text
                          style={[
                            styles.amount,
                            { color: points < 0 ? colors.danger : colors.success },
                          ]}
                        >
                          {points > 0 ? `+${points}` : `${points}`}
                        </Text>
                      }
                    />
                  );
                })}
              </View>
            </>
          ) : null}

          {!activeLoan ? (
            <>
              <Gap h={24} />
              <PrimaryButton
                label={
                  eligibility.isError
                    ? t("loans.buildCreditFirst")
                    : info?.eligible
                      ? t("loans.apply")
                      : t("loans.notEligible")
                }
                disabled={!canApply}
                onPress={onApply}
              />
              {loans.length === 0 && !loansQuery.isError ? (
                <EmptyState
                  title={t("loans.noLoans")}
                  description={t("loans.noLoansText")}
                  icon={<HugeiconsIcon icon={Wallet01Icon} size={26} color={colors.azure} strokeWidth={1.7} />}
                />
              ) : null}
            </>
          ) : null}

          <Gap h={16} />
          <MesobRow icon={HistoryIcon} title={t("loans.viewHistory")} onPress={onViewHistory} />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  tiles: { flexDirection: "row", gap: 10 },
  tile: { flex: 1, borderWidth: 1, borderRadius: 20, padding: 16, gap: 6, alignItems: "flex-start" },
  tileLabel: { fontSize: 12, fontWeight: "700", letterSpacing: 0.4, textTransform: "uppercase" },
  tileValue: { fontSize: 24, fontWeight: "800", letterSpacing: -0.5 },
  tileSub: { fontSize: 12, lineHeight: 16 },
  amount: { fontSize: 15, fontWeight: "800" },
  cardTitle: { fontSize: 17, fontWeight: "800", flex: 1 },
  muted: { fontSize: 13, lineHeight: 19, textAlign: "center", marginTop: 10 },
  rowBetween: { flexDirection: "row", alignItems: "center", gap: 10 },
});
