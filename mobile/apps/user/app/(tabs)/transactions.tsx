/**
 * Activity — Kinetik redesign over real ledger entries
 * (GET /ledger/accounts/:id/entries?limit=100):
 * SearchMorph + FilterChips + MonthCalendar + Timeline rows.
 */
import { useCallback, useMemo, useState } from "react";
import { Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { Calendar01Icon } from "@hugeicons/core-free-icons";
import { useKinetikTheme } from "../../../../src/lib/kinetik/tokens/theme";
import { EmptyState } from "../../../../src/components/kinetik/empty-state";
import { FilterChips } from "../../../../src/components/kinetik/filter-chips";
import { MonthCalendar } from "../../../../src/components/kinetik/month-calendar";
import { SearchMorph } from "../../../../src/components/kinetik/search-morph";
import { Timeline } from "../../../../src/components/kinetik/timeline";
import {
  Card, Header, IconButton, Screen, formatETB,
} from "../../../../src/components/mesob";
import {
  EntriesSkeleton, entryDateLabel, entryTitleKey, useLedgerEntries,
} from "../../../../src/features/wallet/TransactionList";
import { useT } from "../../../../src/i18n";

type Filter = "ALL" | "RECEIVED" | "SENT" | "LOANS" | "IQUB" | "IDDIR";

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

export default function AllTransactionsScreen() {
  const t = useT();
  const router = useRouter();
  const { colors } = useKinetikTheme();
  const { entries, isLoading, isError, refetch, isRefetching } = useLedgerEntries(100);

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("ALL");
  const [day, setDay] = useState<Date | null>(null);
  const [calendarOpen, setCalendarOpen] = useState(false);

  useFocusEffect(useCallback(() => { refetch(); }, [refetch]));

  const marked = useMemo(
    () => entries.map((e) => new Date(e.created_at)).filter((d) => !Number.isNaN(d.getTime())),
    [entries],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((e) => {
      const credit = e.direction === "C";
      const type = e.type ?? "";
      if (filter === "RECEIVED" && !credit) return false;
      if (filter === "SENT" && credit) return false;
      if (filter === "LOANS" && !type.includes("LOAN")) return false;
      if (filter === "IQUB" && !type.includes("IQUB")) return false;
      if (filter === "IDDIR" && !type.includes("IDDIR")) return false;
      if (day && !sameDay(new Date(e.created_at), day)) return false;
      if (q) {
        const hay = `${e.counterparty ?? ""} ${t(entryTitleKey(e))} ${type} ${formatETB(e.amount_minor)}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entries, filter, day, query]);

  const totals = useMemo(() => ({
    inMinor: filtered.filter((e) => e.direction === "C").reduce((s, e) => s + e.amount_minor, 0),
    outMinor: filtered.filter((e) => e.direction !== "C").reduce((s, e) => s + e.amount_minor, 0),
  }), [filtered]);

  return (
    <Screen contentStyle={{ paddingBottom: 140 }} refreshControl={
      <RefreshControl refreshing={isRefetching} onRefresh={() => refetch()} tintColor={colors.azure} />
    }>
      <Header
        title={t("activity.title")}
        onBack={router.canGoBack() ? () => router.back() : undefined}
        right={
          <IconButton icon={Calendar01Icon} label={t("activity.pickDay")}
            onPress={() => setCalendarOpen((o) => !o)} />
        }
      />

      <View style={{ gap: 14 }}>
        <SearchMorph value={query} onChangeText={setQuery}
          placeholder={t("activity.search")} cancelLabel={t("common.cancel")} />
        <FilterChips
          accessibilityLabel={t("activity.title")}
          multiple={false}
          value={[filter]}
          onValueChange={(v) => { if (v[0]) setFilter(v[0] as Filter); }}
          options={[
            { value: "ALL", label: t("activity.all") },
            { value: "RECEIVED", label: t("activity.received") },
            { value: "SENT", label: t("activity.sent") },
            { value: "LOANS", label: t("activity.loans") },
            { value: "IQUB", label: t("activity.iqub") },
            { value: "IDDIR", label: t("activity.iddir") },
          ]}
        />
      </View>

      {calendarOpen ? (
        <Card style={{ marginTop: 14 }}>
          <MonthCalendar
            value={day}
            onChange={(d) => setDay(d)}
            marked={marked}
            maxDate={new Date()}
            monthNames={t("activity.monthNames").split(",")}
            dayNames={t("activity.dayNames").split(",")}
          />
        </Card>
      ) : null}
      {day ? (
        <View style={styles.dayRow}>
          <Text style={[styles.dayText, { color: colors.textMuted }]}>
            {t("activity.selectedDay", {
              date: day.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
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

      <View style={styles.totals}>
        <Card style={{ flex: 1 }}>
          <Text style={[styles.totalLabel, { color: colors.textMuted }]}>{t("activity.moneyIn")}</Text>
          <Text style={[styles.totalValue, { color: colors.success }]}>+ETB {formatETB(totals.inMinor)}</Text>
        </Card>
        <Card style={{ flex: 1 }}>
          <Text style={[styles.totalLabel, { color: colors.textMuted }]}>{t("activity.moneyOut")}</Text>
          <Text style={[styles.totalValue, { color: colors.text }]}>−ETB {formatETB(totals.outMinor)}</Text>
        </Card>
      </View>

      <View style={{ marginTop: 18 }}>
        {isLoading ? (
          <EntriesSkeleton rows={5} />
        ) : isError ? (
          <EmptyState title={t("activity.errorTitle")} description={t("activity.errorText")}
            action={{ label: t("common.retry"), onPress: () => refetch() }} />
        ) : !entries.length ? (
          <EmptyState title={t("activity.emptyTitle")} description={t("activity.emptyText")} />
        ) : !filtered.length ? (
          <EmptyState title={t("activity.noResultsTitle")} description={t("activity.noResultsText")}
            playKey={`${filter}-${query}-${day?.toDateString() ?? ""}`} />
        ) : (
          <Timeline
            playKey={`${filter}-${day?.toDateString() ?? "all"}`}
            events={filtered.map((e) => {
              const credit = e.direction === "C";
              return {
                key: e.id,
                title: e.counterparty || t(entryTitleKey(e)),
                time: entryDateLabel(e.created_at, t("common.today")),
                description: `${credit ? "+" : "−"}ETB ${formatETB(e.amount_minor)}`,
                state: "done" as const,
              };
            })}
          />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  dayRow: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 12,
  },
  dayText: { fontSize: 13.5, fontWeight: "600" },
  totals: { flexDirection: "row", gap: 10, marginTop: 16 },
  totalLabel: { fontSize: 12.5, fontWeight: "700" },
  totalValue: { fontSize: 16.5, fontWeight: "800", marginTop: 4 },
});
