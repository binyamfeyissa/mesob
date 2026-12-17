/**
 * Analytics — Kinetik charts over real ledger entries
 * (GET /ledger/accounts/:id/entries?limit=100). No invented categories:
 * types come from the entries themselves.
 */
import { useMemo } from "react";
import { RefreshControl, StyleSheet, Text, View } from "react-native";
import { Analytics01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { useKinetikTheme } from "../../../../src/lib/kinetik/tokens/theme";
import { BarChart } from "../../../../src/components/kinetik/bar-chart";
import { DonutChart } from "../../../../src/components/kinetik/donut-chart";
import { EmptyState } from "../../../../src/components/kinetik/empty-state";
import { LineChart } from "../../../../src/components/kinetik/line-chart";
import { Card, Header, Screen, SectionTitle, formatETB } from "../../../../src/components/mesob";
import {
  EntriesSkeleton, entryTitleKey, useLedgerEntries, type Entry,
} from "../../../../src/features/wallet/TransactionList";
import { useT } from "../../../../src/i18n";

const MONTHS_BACK = 6;

function monthBuckets(entries: Entry[]) {
  const now = new Date();
  const buckets = Array.from({ length: MONTHS_BACK }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (MONTHS_BACK - 1 - i), 1);
    return { year: d.getFullYear(), month: d.getMonth(), inMinor: 0, outMinor: 0 };
  });
  for (const e of entries) {
    const d = new Date(e.created_at);
    const b = buckets.find((x) => x.year === d.getFullYear() && x.month === d.getMonth());
    if (!b) continue;
    if (e.direction === "C") b.inMinor += e.amount_minor;
    else b.outMinor += e.amount_minor;
  }
  return buckets;
}

export function AnalyticsScreen() {
  const t = useT();
  const { colors } = useKinetikTheme();
  const { entries, isLoading, isError, refetch, isRefetching } = useLedgerEntries(100);

  const monthNames = t("activity.monthNames").split(",");
  const shortMonth = (m: number) => (monthNames[m] ?? "").slice(0, 3);

  const donut = useMemo(() => {
    const byKey = new Map<string, number>();
    for (const e of entries) {
      if (e.direction === "C") continue;
      const key = entryTitleKey(e);
      byKey.set(key, (byKey.get(key) ?? 0) + e.amount_minor / 100);
    }
    return [...byKey.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([key, value]) => ({ label: t(key), value }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entries, t]);

  const buckets = useMemo(() => monthBuckets(entries), [entries]);
  const totals = useMemo(() => ({
    inMinor: entries.filter((e) => e.direction === "C").reduce((s, e) => s + e.amount_minor, 0),
    outMinor: entries.filter((e) => e.direction !== "C").reduce((s, e) => s + e.amount_minor, 0),
  }), [entries]);

  const fmt = (v: number) => `ETB ${formatETB(Math.round(v * 100), 0)}`;

  return (
    <Screen refreshControl={
      <RefreshControl refreshing={isRefetching} onRefresh={() => refetch()} tintColor={colors.azure} />
    }>
      <Header title={t("activity.analytics")} subtitle={t("activity.analyticsSub")} />
      {isLoading ? (
        <EntriesSkeleton rows={3} />
      ) : isError ? (
        <EmptyState title={t("activity.errorTitle")} description={t("activity.errorText")}
          action={{ label: t("common.retry"), onPress: () => refetch() }} />
      ) : !entries.length ? (
        <EmptyState title={t("activity.noDataTitle")} description={t("activity.noDataText")}
          icon={<HugeiconsIcon icon={Analytics01Icon} size={28} color={colors.azure} strokeWidth={1.7} />} />
      ) : (
        <>
          <Text style={[styles.basedOn, { color: colors.textMuted }]}>
            {t("activity.basedOn", { count: entries.length })}
          </Text>
          <View style={styles.totals}>
            <Card style={{ flex: 1 }}>
              <Text style={[styles.totalLabel, { color: colors.textMuted }]}>{t("activity.moneyIn")}</Text>
              <Text style={[styles.totalValue, { color: colors.success }]}>ETB {formatETB(totals.inMinor)}</Text>
            </Card>
            <Card style={{ flex: 1 }}>
              <Text style={[styles.totalLabel, { color: colors.textMuted }]}>{t("activity.moneyOut")}</Text>
              <Text style={[styles.totalValue, { color: colors.text }]}>ETB {formatETB(totals.outMinor)}</Text>
            </Card>
          </View>

          {donut.length ? (
            <>
              <SectionTitle title={t("activity.byType")} />
              <Card>
                <DonutChart data={donut} centerLabel={t("activity.moneyOut")}
                  formatValue={fmt} accessibilityLabel={t("activity.byType")} />
              </Card>
            </>
          ) : null}

          <SectionTitle title={t("activity.outByMonth")} />
          <Card>
            <BarChart
              data={buckets.map((b) => ({ label: shortMonth(b.month), value: b.outMinor / 100 }))}
              formatValue={fmt}
              accessibilityLabel={t("activity.outByMonth")}
            />
          </Card>

          <SectionTitle title={t("activity.netByMonth")} />
          <Card>
            <LineChart
              data={buckets.map((b) => (b.inMinor - b.outMinor) / 100)}
              labels={buckets.map((b) => shortMonth(b.month))}
              formatValue={fmt}
              accessibilityLabel={t("activity.netByMonth")}
            />
          </Card>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  basedOn: { fontSize: 12.5, marginBottom: 12 },
  totals: { flexDirection: "row", gap: 10 },
  totalLabel: { fontSize: 12.5, fontWeight: "700" },
  totalValue: { fontSize: 17, fontWeight: "800", marginTop: 4 },
});
