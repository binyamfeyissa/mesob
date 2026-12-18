/**
 * Loans shared bits — real API shapes only (services/loans domain Loan +
 * EligibilityOutput). No installment schedule exists server-side: a loan has
 * one due_date, so calendar/timeline show created / due / repaid dates only.
 */
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { HugeiconsIcon } from "@hugeicons/react-native";
import {
  Book01Icon, Briefcase02Icon, HeartCheckIcon, Home01Icon,
} from "@hugeicons/core-free-icons";
import { useKinetikTheme } from "../../../../../src/lib/kinetik/tokens/theme";
import { Skeleton, SkeletonGroup } from "../../../../../src/components/kinetik/skeleton-sweep";
import { StepsBar, compactCount } from "../../../../../src/components/kinetik/steps-bar";
import type { TimelineEvent } from "../../../../../src/components/kinetik/timeline";
import { StatusPill, formatETB } from "../../../../../src/components/mesob";
import type { useT } from "../../../../../src/i18n";

export type T = ReturnType<typeof useT>;

export interface Loan {
  loan_id: string;
  status: string;
  principal_minor: number;
  fee_minor: number;
  outstanding_minor: number;
  created_at?: string;
  due_date?: string;
  repaid_at?: string | null;
  purpose?: string;
}

export interface Eligibility {
  eligible: boolean;
  tier: string;
  score: number;
  ceiling_minor: number;
  factors?: { feature: string; impact: number }[];
}

export const isActiveLoan = (l: Loan) =>
  l.status?.toUpperCase() === "ACTIVE" || l.status?.toUpperCase() === "OVERDUE";

export const totalMinor = (l: Loan) => (l.principal_minor ?? 0) + (l.fee_minor ?? 0);
export const paidMinor = (l: Loan) => Math.max(totalMinor(l) - (l.outstanding_minor ?? 0), 0);

/** "ETB 1,250" from minor units (Mesob formatETB returns the number only). */
export const etb = (minor: number, decimals = 0) => `ETB ${formatETB(minor, decimals)}`;

export function fmtDate(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" });
}

export const parseDate = (iso?: string | null): Date | null => {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
};

export function statusLabel(t: T, status: string): string {
  switch (status?.toUpperCase()) {
    case "ACTIVE": return t("loans.statusActive");
    case "OVERDUE": return t("loans.statusOverdue");
    case "REPAID": case "PAID": case "CLOSED": return t("loans.statusRepaid");
    case "DECLINED": return t("loans.statusDeclined");
    case "DEFAULTED": return t("loans.statusDefaulted");
    default: return status || "—";
  }
}

export function statusTone(status: string): "success" | "warning" | "danger" | "neutral" {
  switch (status?.toUpperCase()) {
    case "ACTIVE": return "success";
    case "OVERDUE": case "DEFAULTED": return "danger";
    case "REPAID": case "PAID": case "CLOSED": return "neutral";
    case "DECLINED": return "warning";
    default: return "neutral";
  }
}

/** Purpose is a categorical API field (Business/Personal/Emergency/Education). */
export function purposeLabel(t: T, purpose?: string): string {
  switch ((purpose ?? "").toLowerCase()) {
    case "business": return t("loans.purposeBusiness");
    case "personal": return t("loans.purposePersonal");
    case "emergency": return t("loans.purposeEmergency");
    case "education": return t("loans.purposeEducation");
    default: return purpose?.trim() ? purpose : t("loans.personalLoan");
  }
}

/** Lifecycle from real dates only: created -> due -> repaid (when present). */
export function lifecycleEvents(t: T, loan: Loan): TimelineEvent[] {
  const events: TimelineEvent[] = [];
  if (loan.created_at) {
    events.push({
      key: "created", title: t("loans.created"), time: fmtDate(loan.created_at),
      description: etb(loan.principal_minor), state: "done",
    });
  }
  const due = parseDate(loan.due_date);
  if (due) {
    const repaid = !!loan.repaid_at;
    events.push({
      key: "due", title: t("loans.dueDate"), time: fmtDate(loan.due_date),
      description: etb(totalMinor(loan)),
      state: repaid ? "done" : due.getTime() <= Date.now() ? "current" : "upcoming",
    });
  }
  if (loan.repaid_at) {
    events.push({
      key: "repaid", title: t("loans.repaidOn"), time: fmtDate(loan.repaid_at), state: "done",
    });
  }
  return events;
}

/** Real marked dates for MonthCalendar: created, due, repaid. */
export function markedDates(loan: Loan): Date[] {
  return [loan.created_at, loan.due_date, loan.repaid_at]
    .map(parseDate)
    .filter((d): d is Date => !!d);
}

export function PrimaryButton({
  label, onPress, disabled, danger,
}: {
  label: string; onPress: () => void; disabled?: boolean; danger?: boolean;
}) {
  const { colors } = useKinetikTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        styles.primary,
        {
          backgroundColor: danger ? colors.danger : colors.ember,
          opacity: disabled ? 0.45 : pressed ? 0.85 : 1,
        },
      ]}
    >
      <Text style={[styles.primaryText, { color: danger ? colors.onAzure : colors.onEmber }]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function LoanSkeleton({ label }: { label: string }) {
  return (
    <SkeletonGroup accessibilityLabel={label} style={{ gap: 14 }}>
      <Skeleton height={150} radius={20} />
      <Skeleton height={96} radius={20} />
      <Skeleton height={64} radius={18} />
      <Skeleton height={64} radius={18} />
    </SkeletonGroup>
  );
}

export function SectionLabel({ children }: { children: string }) {
  const { colors } = useKinetikTheme();
  return <Text style={[styles.section, { color: colors.text }]}>{children}</Text>;
}

export function Gap({ h = 14 }: { h?: number }) {
  return <View style={{ height: h }} />;
}

/**
 * The one loan graph everywhere (dashboard / detail / review): Kinetik
 * Steps Bar, label "Loan", total loan under it, paid + remaining on the
 * right, "$" knob instead of the stick walker, k-format scale below.
 * Amounts enter in minor units; the bar works in whole birr so the scale
 * reads 0 / 6.3k / 12.5k, not minor-unit thousands.
 */
export function LoanStepsBar({
  t, paidMinor: paid, remainingMinor, totalMinor: total, accessibilityLabel,
}: {
  t: T;
  paidMinor: number;
  remainingMinor: number;
  totalMinor: number;
  accessibilityLabel?: string;
}) {
  return (
    <StepsBar
      card={false}
      label={t("loans.loan")}
      valueLabel={etb(total)}
      steps={Math.max(paid, 0) / 100}
      goal={Math.max(total, 0) / 100}
      sideLines={[
        `${t("loans.paid")} ${etb(Math.max(paid, 0))}`,
        `${t("loans.remaining")} ${etb(Math.max(remainingMinor, 0))}`,
      ]}
      knobGlyph="$"
      accessibilityLabel={
        accessibilityLabel ??
        `${t("loans.loan")} ${etb(total)}, ${t("loans.paid")} ${etb(Math.max(paid, 0))}, ` +
          `${t("loans.remaining")} ${etb(Math.max(remainingMinor, 0))}`
      }
      style={{ marginTop: 12 }}
    />
  );
}

function purposeIcon(purpose?: string) {
  switch ((purpose ?? "").toLowerCase()) {
    case "education": return Book01Icon;
    case "emergency": return HeartCheckIcon;
    case "personal": return Home01Icon;
    default: return Briefcase02Icon;
  }
}

/**
 * Loan-history card (new): purpose medallion, principal, status, due date,
 * and a paid-share track with k-format paid / remaining under it. Every
 * number is the real loan row; declined loans simply show an empty track.
 */
export function LoanHistoryCard({
  t, loan, onPress,
}: {
  t: T;
  loan: Loan;
  onPress: () => void;
}) {
  const { colors } = useKinetikTheme();
  const total = totalMinor(loan);
  const paid = paidMinor(loan);
  const share = total > 0 ? Math.min(1, paid / total) : 0;
  const overdue = loan.status?.toUpperCase() === "OVERDUE";
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${purposeLabel(t, loan.purpose)} ${etb(loan.principal_minor)}, ${statusLabel(t, loan.status)}`}
      style={({ pressed }) => [
        styles.historyCard,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <View style={styles.historyHead}>
        <View style={[styles.medallion, { backgroundColor: colors.azureSoft }]}>
          <HugeiconsIcon icon={purposeIcon(loan.purpose)} size={22} color={colors.azure} strokeWidth={1.7} />
        </View>
        <View style={styles.historyMain}>
          <Text style={[styles.historyTitle, { color: colors.text }]} numberOfLines={1}>
            {purposeLabel(t, loan.purpose)}
          </Text>
          <Text style={[styles.historySub, { color: overdue ? colors.danger : colors.textMuted }]} numberOfLines={1}>
            {overdue
              ? t("loans.wasDueOn", { date: fmtDate(loan.due_date) })
              : t("loans.dueOn", { date: fmtDate(loan.due_date) })}
          </Text>
        </View>
        <View style={styles.historySide}>
          <Text style={[styles.historyAmount, { color: colors.text }]} numberOfLines={1}>
            {etb(loan.principal_minor)}
          </Text>
          <StatusPill label={statusLabel(t, loan.status)} tone={statusTone(loan.status)} />
        </View>
      </View>
      <View style={[styles.historyTrack, { backgroundColor: colors.track }]}>
        <View
          style={[
            styles.historyFill,
            {
              width: `${Math.round(share * 100)}%`,
              backgroundColor: overdue ? colors.danger : colors.success,
            },
          ]}
        />
      </View>
      <View style={styles.historyScale}>
        <Text style={[styles.historyScaleText, { color: colors.textMuted }]}>
          {t("loans.paid")} {compactCount(paid / 100)}
        </Text>
        <Text style={[styles.historyScaleText, { color: colors.textMuted }]}>
          {t("loans.remaining")} {compactCount(Math.max(loan.outstanding_minor, 0) / 100)}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  primary: {
    minHeight: 54, borderRadius: 18, alignItems: "center", justifyContent: "center",
    paddingHorizontal: 18,
  },
  primaryText: { fontSize: 16, fontWeight: "700" },
  section: { fontSize: 17, fontWeight: "800", letterSpacing: -0.3, marginTop: 24, marginBottom: 12 },
  historyCard: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 12 },
  historyHead: { flexDirection: "row", alignItems: "center", gap: 12 },
  medallion: {
    width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center",
  },
  historyMain: { flex: 1, gap: 3 },
  historyTitle: { fontSize: 16, fontWeight: "800" },
  historySub: { fontSize: 12.5, fontWeight: "600" },
  historySide: { alignItems: "flex-end", gap: 5 },
  historyAmount: { fontSize: 16, fontWeight: "800" },
  historyTrack: { height: 8, borderRadius: 4, overflow: "hidden" },
  historyFill: { height: "100%", borderRadius: 4, minWidth: 0 },
  historyScale: { flexDirection: "row", justifyContent: "space-between" },
  historyScaleText: { fontSize: 12, fontWeight: "700" },
});
