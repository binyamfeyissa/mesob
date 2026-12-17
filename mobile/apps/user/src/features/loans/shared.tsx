/**
 * Loans shared bits — real API shapes only (services/loans domain Loan +
 * EligibilityOutput). No installment schedule exists server-side: a loan has
 * one due_date, so calendar/timeline show created / due / repaid dates only.
 */
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useKinetikTheme } from "../../../../../src/lib/kinetik/tokens/theme";
import { Skeleton, SkeletonGroup } from "../../../../../src/components/kinetik/skeleton-sweep";
import type { TimelineEvent } from "../../../../../src/components/kinetik/timeline";
import { formatETB } from "../../../../../src/components/mesob";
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

const styles = StyleSheet.create({
  primary: {
    minHeight: 54, borderRadius: 18, alignItems: "center", justifyContent: "center",
    paddingHorizontal: 18,
  },
  primaryText: { fontSize: 16, fontWeight: "700" },
  section: { fontSize: 17, fontWeight: "800", letterSpacing: -0.3, marginTop: 24, marginBottom: 12 },
});
