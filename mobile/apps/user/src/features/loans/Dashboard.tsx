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
import { HugeiconsIcon } from "@hugeicons/react-native";
import {
  Alert01Icon, CheckmarkCircle02Icon, HistoryIcon, Wallet01Icon,
} from "@hugeicons/core-free-icons";
import { useKinetikTheme } from "../../../../../src/lib/kinetik/tokens/theme";
import { CreditScore } from "../../../../../src/components/kinetik/credit-score";
import { TipBubble } from "../../../../../src/components/kinetik/tip-bubble";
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
  Gap, LoanSkeleton, LoanStepsBar, PrimaryButton, SectionLabel, etb, fmtDate,
  isActiveLoan, lifecycleEvents, markedDates, paidMinor, parseDate, purposeLabel,
  statusLabel, statusTone, totalMinor, type Eligibility, type Loan, type T,
} from "./shared";

interface DashboardProps {
  onApply: () => void;
  onViewHistory: () => void;
  onRepay: (id: string, outstandingMinor: number) => void;
  onViewLoanDetails?: (id: string) => void;
}

function factorLabel(t: T, feature: string): string {
  const f = feature.toLowerCase();
  if (f.includes("iqub") || f.includes("punctuality")) return t("loans.factorIqub");
  if (f.includes("tenure") || f.includes("months_active")) return t("loans.factorTenure");
  if (f.includes("saving") || f.includes("velocity") || f.includes("balance")) return t("loans.factorSavings");
  if (f.includes("repaid")) return t("loans.factorRepaid");
  if (f.includes("default")) return t("loans.factorDefault");
  return feature.replace(/_/g, " ");
}

export function Dashboard({ onApply, onViewHistory, onRepay, onViewLoanDetails }: DashboardProps) {
  const t = useT();
  const { colors } = useKinetikTheme();
  const [refreshing, setRefreshing] = useState(false);
  const [pickedDay, setPickedDay] = useState<Date | null>(null);
  const [factorsOpen, setFactorsOpen] = useState(true);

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

          {/* Apply lives in the Credit Score card header (Kinetik action);
              max amount + tier are one quiet footer line inside the card.
              No separate borrowing-power / tier cards, no bottom Apply. */}
          {hasScore ? (
            <CreditScore
              score={info.score}
              min={0}
              max={1000}
              title={t("loans.creditScore")}
              emptyHint={t("loans.noScoreText")}
              sentencePrefix={t("loans.scoreSentence")}
              scaleLabel={t("loans.scoreScale")}
              action={
                activeLoan
                  ? undefined
                  : {
                      label: info.eligible ? t("loans.applyShort") : t("loans.notEligible"),
                      disabled: !canApply,
                      onPress: onApply,
                    }
              }
              footer={
                <Text style={[styles.creditFooter, { color: colors.textMuted }]}>
                  {t("loans.borrowingPower")}: {etb(info.ceiling_minor ?? 0)}
                  {"  ·  "}
                  {t("loans.tier")}: {info.tier && info.tier !== "UNSCORED" ? info.tier : "—"}
                  {"  ·  "}
                  {info.eligible ? t("loans.eligible") : t("loans.notEligible")}
                </Text>
              }
            />
          ) : (
            <Card>
              <EmptyState
                title={t("loans.noScoreTitle")}
                description={historyError ? t("loans.historyBuildingText") : t("loans.noScoreText")}
                icon={<HugeiconsIcon icon={Wallet01Icon} size={26} color={colors.azure} strokeWidth={1.7} />}
              />
              {info ? (
                <Text style={[styles.creditFooter, { color: colors.textMuted, textAlign: "center" }]}>
                  {t("loans.borrowingPower")}: {etb(info.ceiling_minor ?? 0)}
                  {"  ·  "}
                  {t("loans.tier")}: {info.tier && info.tier !== "UNSCORED" ? info.tier : "—"}
                </Text>
              ) : null}
              {!activeLoan ? (
                <>
                  <Gap h={16} />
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
                </>
              ) : null}
            </Card>
          )}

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
                <LoanStepsBar
                  t={t}
                  paidMinor={paidMinor(activeLoan)}
                  remainingMinor={activeLoan.outstanding_minor}
                  totalMinor={totalMinor(activeLoan)}
                  accessibilityLabel={t("loans.currentLoan")}
                />
                <Text style={[styles.muted, { color: overdue ? colors.danger : colors.textMuted }]}>
                  {overdue
                    ? t("loans.wasDueOn", { date: fmtDate(activeLoan.due_date) })
                    : t("loans.dueOn", { date: fmtDate(activeLoan.due_date) })}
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
              <Gap h={24} />
              {/* What-affects-score as one Tip Bubble, not a table of rows.
                  Open by default; the wrapper reserves the bubble's height
                  so it never covers what follows. Tap the anchor to close. */}
              <View
                style={{
                  minHeight: factorsOpen ? 76 + (info.factors.length + 1) * 22 : 44,
                }}
              >
                <TipBubble
                  placement="bottom"
                  align="start"
                  width={300}
                  duration={0}
                  open={factorsOpen}
                  onOpenChange={setFactorsOpen}
                  accessibilityLabel={t("loans.factorsTitle")}
                  content={[
                    t("loans.factorsSubtitle", { score: info.score }),
                    ...info.factors.map((factor) => {
                      const points = Math.round(factor.impact * 1000);
                      return `${factorLabel(t, factor.feature)}  ${points > 0 ? `+${points}` : points}`;
                    }),
                  ].join("\n")}
                >
                  <View style={styles.tipAnchor}>
                    <HugeiconsIcon
                      icon={CheckmarkCircle02Icon}
                      size={20}
                      color={colors.azure}
                      strokeWidth={1.8}
                    />
                    <Text style={[styles.tipAnchorText, { color: colors.text }]}>
                      {t("loans.factorsTitle")}
                    </Text>
                  </View>
                </TipBubble>
              </View>
            </>
          ) : null}

          {!activeLoan && loans.length === 0 && !loansQuery.isError ? (
            <>
              <Gap h={16} />
              <EmptyState
                title={t("loans.noLoans")}
                description={t("loans.noLoansText")}
                icon={<HugeiconsIcon icon={Wallet01Icon} size={26} color={colors.azure} strokeWidth={1.7} />}
              />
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
  creditFooter: { fontSize: 13, lineHeight: 19, fontWeight: "600" },
  tipAnchor: { flexDirection: "row", alignItems: "center", gap: 8 },
  tipAnchorText: { fontSize: 16, fontWeight: "800", letterSpacing: -0.3 },
  cardTitle: { fontSize: 17, fontWeight: "800", flex: 1 },
  muted: { fontSize: 13, lineHeight: 19, textAlign: "center", marginTop: 10 },
  rowBetween: { flexDirection: "row", alignItems: "center", gap: 10 },
});
