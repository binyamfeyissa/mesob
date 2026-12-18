/**
 * Ledger entries — shared by Activity, Analytics, Statements and lists.
 * Real endpoint only: GET /ledger/accounts/:id/entries.
 * Entries carry no counterparty/currency from the server, so titles come
 * from the entry type and amounts are shown in ETB.
 */
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react-native";
import {
  ArrowDownRight01Icon, ArrowRight01Icon, ArrowUpRight01Icon, Briefcase02Icon, Coins01Icon,
  Invoice01Icon, Shield01Icon, Store01Icon, Wallet01Icon,
} from "@hugeicons/core-free-icons";
import { apiFetch } from "../../api/client";
import { useAuthStore } from "../../lib/authStore";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { EmptyState } from "../../components/kinetik/empty-state";
import { Skeleton, SkeletonGroup } from "../../components/kinetik/skeleton-sweep";
import { formatETB } from "../../components/mesob";
import { useT } from "../../i18n";

export interface Entry {
  id: string;
  direction: "D" | "C";
  amount_minor: number;
  currency?: string;
  type?: string;
  counterparty?: string;
  created_at: string;
}

export function useLedgerEntries(limit = 100) {
  const accountId = useAuthStore((s) => s.user?.walletAccountId ?? "");
  const query = useQuery<{ data: Entry[] }>({
    queryKey: ["entries", accountId, limit],
    queryFn: () => apiFetch(`/ledger/accounts/${accountId}/entries?limit=${limit}`),
    enabled: !!accountId,
  });
  return { ...query, accountId, entries: query.data?.data ?? [] };
}

const TYPE_KEY: Record<string, string> = {
  LOAN_REPAYMENT: "activity.typeLoanRepayment",
  LOAN_DISBURSEMENT: "activity.typeLoanDisbursement",
  IQUB_CONTRIBUTION: "activity.typeIqub",
  IDDIR_PAYMENT: "activity.typeIddir",
  CASH_IN: "activity.typeCashIn",
  CASH_OUT: "activity.typeCashOut",
  MERCHANT_PAYMENT: "activity.typeMerchant",
  BILL_PAYMENT: "activity.typeBill",
};

/** Route params for /transaction — the exact entry the user tapped. */
export function transactionParams(e: Entry): Record<string, string> {
  return {
    id: e.id ?? "",
    direction: e.direction,
    amountMinor: String(e.amount_minor),
    currency: e.currency ?? "",
    type: e.type ?? "",
    counterparty: e.counterparty ?? "",
    createdAt: e.created_at ?? "",
  };
}

export function entryTitleKey(e: Entry): string {
  return TYPE_KEY[e.type ?? ""] ?? (e.direction === "C" ? "activity.typeReceived" : "activity.typeSent");
}

/** Back-compat English title for older callers. */
export function formatTxnTitle(type?: string, counterparty?: string, isCredit?: boolean): string {
  if (counterparty) return counterparty;
  const labels: Record<string, string> = {
    LOAN_REPAYMENT: "Loan repayment", LOAN_DISBURSEMENT: "Loan disbursement",
    IQUB_CONTRIBUTION: "Iqub contribution", IDDIR_PAYMENT: "Iddir premium",
    CASH_IN: "Agent cash in", CASH_OUT: "Agent cash out",
    MERCHANT_PAYMENT: "Merchant payment", BILL_PAYMENT: "Bill payment",
  };
  return labels[type ?? ""] ?? (isCredit ? "Money received" : "Money sent");
}

export function entryIcon(type?: string, isCredit?: boolean): IconSvgElement {
  switch (type) {
    case "LOAN_REPAYMENT":
    case "LOAN_DISBURSEMENT": return Briefcase02Icon;
    case "IQUB_CONTRIBUTION": return Coins01Icon;
    case "IDDIR_PAYMENT": return Shield01Icon;
    case "CASH_IN":
    case "CASH_OUT": return Wallet01Icon;
    case "MERCHANT_PAYMENT": return Store01Icon;
    case "BILL_PAYMENT": return Invoice01Icon;
    default: return isCredit ? ArrowDownRight01Icon : ArrowUpRight01Icon;
  }
}

/** Back-compat meta (icon + tag only; colours come from the theme now). */
export function getTxnMeta(type?: string, isCredit?: boolean) {
  return { icon: entryIcon(type, isCredit), tag: formatTxnTitle(type, undefined, isCredit) };
}

export function entryDateLabel(iso: string, todayLabel: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  return d.toDateString() === new Date().toDateString()
    ? `${todayLabel}, ${time}`
    : `${d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}, ${time}`;
}

export function EntryRow({ entry, onPress }: { entry: Entry; onPress?: (e: Entry) => void }) {
  const t = useT();
  const { colors } = useKinetikTheme();
  const credit = entry.direction === "C";
  const title = entry.counterparty || t(entryTitleKey(entry));
  const body = (
    <>
      <View style={[styles.iconWrap, { backgroundColor: credit ? colors.azureSoft : colors.emberSoft }]}>
        <HugeiconsIcon icon={entryIcon(entry.type, credit)} size={20}
          color={credit ? colors.azure : colors.text} strokeWidth={1.8} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>{title}</Text>
        <Text style={[styles.sub, { color: colors.textMuted }]} numberOfLines={1}>
          {entryDateLabel(entry.created_at, t("common.today"))}
        </Text>
      </View>
      <Text style={[styles.amount, { color: credit ? colors.success : colors.text }]}>
        {credit ? "+" : "−"}ETB {formatETB(entry.amount_minor)}
      </Text>
      {onPress ? (
        <HugeiconsIcon icon={ArrowRight01Icon} size={16} color={colors.textMuted} strokeWidth={2} />
      ) : null}
    </>
  );
  const style = [styles.row, { backgroundColor: colors.surface, borderColor: colors.border }];
  return onPress ? (
    <Pressable onPress={() => onPress(entry)} accessibilityRole="button"
      accessibilityLabel={`${title}, ${credit ? "+" : "-"}ETB ${formatETB(entry.amount_minor)}`}
      style={({ pressed }) => [...style, pressed && { opacity: 0.75 }]}>
      {body}
    </Pressable>
  ) : (
    <View style={style}>{body}</View>
  );
}

export function EntriesSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <SkeletonGroup>
      <View style={{ gap: 10 }}>
        {Array.from({ length: rows }).map((_, i) => (
          <Skeleton key={i} height={68} radius={18} />
        ))}
      </View>
    </SkeletonGroup>
  );
}

export function TransactionList({
  limit = 5, onPressItem,
}: {
  limit?: number;
  onPressItem?: (item: Entry) => void;
  compact?: boolean;
}) {
  const t = useT();
  const { entries, isLoading, isError, refetch } = useLedgerEntries(limit);
  if (isLoading) return <EntriesSkeleton rows={3} />;
  if (isError) {
    return (
      <EmptyState title={t("activity.errorTitle")} description={t("activity.errorText")}
        action={{ label: t("common.retry"), onPress: () => refetch() }} />
    );
  }
  if (!entries.length) {
    return <EmptyState title={t("activity.emptyTitle")} description={t("activity.emptyText")} />;
  }
  return (
    <View style={{ gap: 10 }}>
      {entries.slice(0, limit).map((e) => (
        <EntryRow key={e.id} entry={e} onPress={onPressItem} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 18,
    borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12, minHeight: 68,
  },
  iconWrap: { width: 42, height: 42, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 15, fontWeight: "700" },
  sub: { fontSize: 12.5, marginTop: 2 },
  amount: { fontSize: 15, fontWeight: "800" },
});
