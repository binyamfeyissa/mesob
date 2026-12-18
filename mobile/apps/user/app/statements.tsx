/**
 * Statements — real ledger entries grouped by month with in/out/net.
 * No export endpoint exists, so no fake download button.
 */
import { useMemo, useState } from "react";
import { Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Invoice01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { useKinetikTheme } from "../../../src/lib/kinetik/tokens/theme";
import { EmptyState } from "../../../src/components/kinetik/empty-state";
import { NoticeBar } from "../../../src/components/kinetik/notice-bar";
import { BarChart } from "../../../src/components/kinetik/bar-chart";
import { DonutChart } from "../../../src/components/kinetik/donut-chart";
import { LineChart } from "../../../src/components/kinetik/line-chart";
import { MonthCalendar } from "../../../src/components/kinetik/month-calendar";
import { Card, Header, Screen, SectionTitle, formatETB } from "../../../src/components/mesob";
import {
  EntriesSkeleton, EntryRow, transactionParams, useLedgerEntries, type Entry,
} from "../../../src/features/wallet/TransactionList";
import { useT } from "../../../src/i18n";

interface MonthGroup {
  key: string;
  year: number;
  month: number;
  inMinor: number;
  outMinor: number;
  entries: Entry[];
}

export default function StatementsRoute() {
  const t = useT();
  const router = useRouter();
  const { colors } = useKinetikTheme();
  const { entries, isLoading, isError, refetch, isRefetching } = useLedgerEntries(100);
  const monthNames = t("activity.monthNames").split(",");
  const [day, setDay] = useState<Date | null>(null);

  const groups = useMemo<MonthGroup[]>(() => {
    const map = new Map<string, MonthGroup>();
    for (const e of entries) {
      const d = new Date(e.created_at);
      if (Number.isNaN(d.getTime())) continue;
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      const g = map.get(key) ?? {
        key, year: d.getFullYear(), month: d.getMonth(), inMinor: 0, outMinor: 0, entries: [],
      };
      if (e.direction === "C") g.inMinor += e.amount_minor;
      else g.outMinor += e.amount_minor;
      g.entries.push(e);
      map.set(key, g);
    }
    return [...map.values()].sort((a, b) => b.year - a.year || b.month - a.month);
  }, [entries]);

  const marked = useMemo(
    () => entries.map((e) => new Date(e.created_at)).filter((d) => !Number.isNaN(d.getTime())),
    [entries],
  );
  const shown = day
    ? groups.filter((g) => g.year === day.getFullYear() && g.month === day.getMonth())
    : groups;
  const focus = shown[0];
  const chrono = [...groups].reverse();
  const shortMonth = (m: number) => (monthNames[m] ?? "").slice(0, 3);
  const fmt = (v: number) => `ETB ${formatETB(Math.round(v * 100), 0)}`;

  return (
    <Screen refreshControl={
      <RefreshControl refreshing={isRefetching} onRefresh={() => refetch()} tintColor={colors.azure} />
    }>
      <Header title={t("activity.statements")} subtitle={t("activity.statementsSub")}
        onBack={() => { if (router.canGoBack()) router.back(); }} />
      <NoticeBar tone="neutral" messages={[{ text: t("activity.noExport") }]} />
      <View style={{ height: 16 }} />
      {entries.length ? (
        <Card style={{ marginBottom: 16 }}>
          <MonthCalendar
            value={day}
            onChange={setDay}
            marked={marked}
            maxDate={new Date()}
            monthNames={monthNames}
            dayNames={t("activity.dayNames").split(",")}
          />
          {day ? (
            <View style={styles.dayRow}>
              <Text style={[styles.dayText, { color: colors.textMuted }]}>
                {t("activity.selectedDay", {
                  date: `${monthNames[day.getMonth()] ?? ""} ${day.getFullYear()}`,
                })}
              </Text>
              <Pressable onPress={() => setDay(null)} accessibilityRole="button"
                accessibilityLabel={t("activity.clearDay")} hitSlop={8}>
                <Text style={{ color: colors.azure, fontWeight: "800", fontSize: 13.5 }}>
                  {t("activity.clearDay")}
                </Text>
              </Pressable>
            </View>
          ) : null}
        </Card>
      ) : null}
      {isLoading ? (
        <EntriesSkeleton rows={4} />
      ) : isError ? (
        <EmptyState title={t("activity.errorTitle")} description={t("activity.errorText")}
          action={{ label: t("common.retry"), onPress: () => refetch() }} />
      ) : !shown.length ? (
        <EmptyState title={t("activity.emptyTitle")} description={t("activity.emptyText")}
          icon={<HugeiconsIcon icon={Invoice01Icon} size={28} color={colors.azure} strokeWidth={1.7} />} />
      ) : (
        <View style={{ gap: 22 }}>
          {focus ? (
            <View style={{ gap: 10 }}>
              <SectionTitle title={`${t("activity.inVsOut")} · ${monthNames[focus.month] ?? ""} ${focus.year}`} />
              <Card>
                <DonutChart
                  data={[
                    { label: t("activity.moneyIn"), value: focus.inMinor / 100 },
                    { label: t("activity.moneyOut"), value: focus.outMinor / 100 },
                  ].filter((d) => d.value > 0)}
                  centerLabel={t("activity.net")}
                  formatValue={fmt}
                  accessibilityLabel={t("activity.inVsOut")}
                />
              </Card>
              <SectionTitle title={t("activity.outByMonth")} />
              <Card>
                <BarChart
                  data={chrono.map((g) => ({ label: shortMonth(g.month), value: g.outMinor / 100 }))}
                  formatValue={fmt}
                  accessibilityLabel={t("activity.outByMonth")}
                />
              </Card>
              <SectionTitle title={t("activity.netByMonth")} />
              <Card>
                <LineChart
                  data={chrono.map((g) => (g.inMinor - g.outMinor) / 100)}
                  labels={chrono.map((g) => shortMonth(g.month))}
                  formatValue={fmt}
                  accessibilityLabel={t("activity.netByMonth")}
                />
              </Card>
            </View>
          ) : null}
          {shown.map((g) => {
            const net = g.inMinor - g.outMinor;
            return (
              <View key={g.key} style={{ gap: 10 }}>
                <Text style={[styles.month, { color: colors.text }]}>
                  {monthNames[g.month] ?? ""} {g.year}
                </Text>
                <Card>
                  <View style={styles.summaryRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.label, { color: colors.textMuted }]}>{t("activity.monthIn")}</Text>
                      <Text style={[styles.value, { color: colors.success }]}>+ETB {formatETB(g.inMinor)}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.label, { color: colors.textMuted }]}>{t("activity.monthOut")}</Text>
                      <Text style={[styles.value, { color: colors.text }]}>−ETB {formatETB(g.outMinor)}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.label, { color: colors.textMuted }]}>{t("activity.net")}</Text>
                      <Text style={[styles.value, { color: net >= 0 ? colors.success : colors.danger }]}>
                        {net >= 0 ? "+" : "−"}ETB {formatETB(Math.abs(net))}
                      </Text>
                    </View>
                  </View>
                </Card>
                {g.entries.map((e) => (
                  <EntryRow key={e.id} entry={e}
                    onPress={() => router.push({ pathname: "/transaction", params: transactionParams(e) } as any)} />
                ))}
              </View>
            );
          })}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  month: { fontSize: 17, fontWeight: "800", letterSpacing: -0.3 },
  dayRow: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 12,
  },
  dayText: { fontSize: 13.5, fontWeight: "600" },
  summaryRow: { flexDirection: "row", gap: 10 },
  label: { fontSize: 12.5, fontWeight: "700" },
  value: { fontSize: 15.5, fontWeight: "800", marginTop: 4 },
});
