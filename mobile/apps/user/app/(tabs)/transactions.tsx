/**
 * Activity — simple and clean over real ledger entries
 * (GET /ledger/accounts/:id/entries?limit=100):
 * one header row (title, search, calendar), one scrolling chip row,
 * a compact in/out strip for the current filter, then clean timeline
 * rows grouped by day. Search/filter/day logic unchanged.
 */
import { useCallback, useMemo, useState } from "react";
import {
  Pressable, RefreshControl, ScrollView, StyleSheet, Text, View,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react-native";
import {
  ArrowDownLeft01Icon, ArrowLeft01Icon, ArrowRight01Icon, ArrowUpRight01Icon, Calendar01Icon,
  Cancel01Icon, Tick02Icon,
} from "@hugeicons/core-free-icons";
import { useKinetikTheme } from "../../../../src/lib/kinetik/tokens/theme";
import { EmptyState } from "../../../../src/components/kinetik/empty-state";
import { MonthCalendar } from "../../../../src/components/kinetik/month-calendar";
import { SearchMorph } from "../../../../src/components/kinetik/search-morph";
import { Card, IconButton, Screen, formatETB } from "../../../../src/components/mesob";
import {
  EntriesSkeleton, entryDateLabel, entryTitleKey, transactionParams, useLedgerEntries, type Entry,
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
  const [searchOpen, setSearchOpen] = useState(false);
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

  // Group the visible rows by calendar day, newest first (API order kept).
  const groups = useMemo(() => {
    const out: { key: string; label: string; rows: Entry[] }[] = [];
    for (const e of filtered) {
      const d = new Date(e.created_at);
      const key = Number.isNaN(d.getTime()) ? "unknown" : d.toDateString();
      const last = out[out.length - 1];
      if (last && last.key === key) last.rows.push(e);
      else {
        const label = Number.isNaN(d.getTime())
          ? ""
          : d.toDateString() === new Date().toDateString()
            ? t("common.today")
            : d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" });
        out.push({ key, label, rows: [e] });
      }
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtered]);

  const chips: { value: Filter; label: string }[] = [
    { value: "ALL", label: t("activity.all") },
    { value: "RECEIVED", label: t("activity.received") },
    { value: "SENT", label: t("activity.sent") },
    { value: "LOANS", label: t("activity.loans") },
    { value: "IQUB", label: t("activity.iqub") },
    { value: "IDDIR", label: t("activity.iddir") },
  ];

  return (
    <Screen contentStyle={{ paddingBottom: 140 }} refreshControl={
      <RefreshControl refreshing={isRefetching} onRefresh={() => refetch()} tintColor={colors.azure} />
    }>
      {/* One header row: back, title, search, calendar.
          Opening search gives the field the whole row. */}
      <View style={styles.headerRow}>
        {!searchOpen && router.canGoBack() ? (
          <IconButton icon={ArrowLeft01Icon} label={t("money.back")} onPress={() => router.back()} />
        ) : null}
        {!searchOpen ? (
          <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
            {t("activity.title")}
          </Text>
        ) : null}
        <SearchMorph
          value={query}
          onChangeText={setQuery}
          open={searchOpen}
          onOpenChange={setSearchOpen}
          placeholder={t("activity.search")}
          cancelLabel={t("common.cancel")}
          style={styles.search}
        />
        {!searchOpen ? (
          <View>
            <IconButton
              icon={Calendar01Icon}
              label={t("activity.pickDay")}
              onPress={() => setCalendarOpen((o) => !o)}
            />
            {day ? <View style={[styles.dayDot, { backgroundColor: colors.azure }]} /> : null}
          </View>
        ) : null}
      </View>

      {/* Single scrolling chip row (never wraps to a second row). */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chipScroll}
        contentContainerStyle={styles.chipRow}
        accessibilityRole="radiogroup"
        accessibilityLabel={t("activity.title")}
      >
        {chips.map((chip) => {
          const active = filter === chip.value;
          return (
            <Pressable
              key={chip.value}
              onPress={() => setFilter(chip.value)}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
              accessibilityLabel={chip.label}
              style={({ pressed }) => [
                styles.chip,
                {
                  backgroundColor: active ? colors.azureSoft : colors.surface,
                  borderColor: active ? colors.azure : colors.border,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              {active ? (
                <HugeiconsIcon icon={Tick02Icon} size={14} color={colors.azure} strokeWidth={2.4} />
              ) : null}
              <Text style={[styles.chipText, { color: active ? colors.text : colors.textMuted }]}>
                {chip.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {calendarOpen ? (
        <Card style={{ marginTop: 4 }}>
          <MonthCalendar
            value={day}
            onChange={(d) => { setDay(d); setCalendarOpen(false); }}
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
          <Pressable
            onPress={() => setDay(null)}
            accessibilityRole="button"
            accessibilityLabel={t("activity.clearDay")}
            hitSlop={8}
            style={styles.clearDay}
          >
            <Text style={{ color: colors.azure, fontWeight: "800", fontSize: 13.5 }}>
              {t("activity.clearDay")}
            </Text>
            <HugeiconsIcon icon={Cancel01Icon} size={14} color={colors.azure} strokeWidth={2.2} />
          </Pressable>
        </View>
      ) : null}

      {/* Compact in/out for what is on screen. */}
      <View style={[styles.totals, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <TotalStat
          icon={ArrowDownLeft01Icon}
          tint={colors.success}
          label={t("activity.moneyIn")}
          value={`+ETB ${formatETB(totals.inMinor)}`}
          valueColor={colors.success}
        />
        <View style={[styles.totalsSep, { backgroundColor: colors.border }]} />
        <TotalStat
          icon={ArrowUpRight01Icon}
          tint={colors.azure}
          label={t("activity.moneyOut")}
          value={`−ETB ${formatETB(totals.outMinor)}`}
          valueColor={colors.text}
        />
      </View>

      <View style={{ marginTop: 20 }}>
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
          groups.map((group) => (
            <View key={group.key} style={styles.group}>
              <Text style={[styles.groupLabel, { color: colors.textMuted }]}>{group.label}</Text>
              <View style={[styles.rows, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                {group.rows.map((e, i) => (
                  <ActivityRow key={e.id} entry={e} first={i === 0}
                    onPress={() => router.push({ pathname: "/transaction", params: transactionParams(e) } as any)} />
                ))}
              </View>
            </View>
          ))
        )}
      </View>
    </Screen>
  );
}

function TotalStat({
  icon, tint, label, value, valueColor,
}: {
  icon: IconSvgElement;
  tint: string;
  label: string;
  value: string;
  valueColor: string;
}) {
  const { colors } = useKinetikTheme();
  return (
    <View style={styles.totalStat}>
      <View style={styles.totalLabelRow}>
        <HugeiconsIcon icon={icon} size={13} color={tint} strokeWidth={2.2} />
        <Text style={[styles.totalLabel, { color: colors.textMuted }]} numberOfLines={1}>
          {label}
        </Text>
      </View>
      <Text
        style={[styles.totalValue, { color: valueColor }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
      >
        {value}
      </Text>
    </View>
  );
}

/** One clean timeline row: direction disc, title + time, signed amount. */
function ActivityRow({ entry, first, onPress }: { entry: Entry; first: boolean; onPress: () => void }) {
  const t = useT();
  const { colors } = useKinetikTheme();
  const credit = entry.direction === "C";
  const title = entry.counterparty || t(entryTitleKey(entry));
  const when = entryDateLabel(entry.created_at, t("common.today"));
  const parsed = new Date(entry.created_at);
  const time = Number.isNaN(parsed.getTime())
    ? ""
    : parsed.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.row,
        !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
        pressed && { opacity: 0.7 },
      ]}
      accessibilityLabel={`${title}, ${credit ? "+" : "−"}ETB ${formatETB(entry.amount_minor)}, ${when}`}
    >
      <View
        style={[
          styles.rowDisc,
          { backgroundColor: credit ? colors.azureSoft : colors.surfaceSunken },
        ]}
      >
        <HugeiconsIcon
          icon={credit ? ArrowDownLeft01Icon : ArrowUpRight01Icon}
          size={17}
          color={credit ? colors.success : colors.textMuted}
          strokeWidth={2}
        />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[styles.rowTitle, { color: colors.text }]} numberOfLines={1}>{title}</Text>
        <Text style={[styles.rowTime, { color: colors.textMuted }]} numberOfLines={1}>
          {credit ? t("common.received") : t("common.sent")}{time ? ` · ${time}` : ""}
        </Text>
      </View>
      <Text
        style={[styles.rowAmount, { color: credit ? colors.success : colors.text }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.75}
      >
        {credit ? "+" : "−"}ETB {formatETB(entry.amount_minor)}
      </Text>
      <HugeiconsIcon icon={ArrowRight01Icon} size={16} color={colors.textMuted} strokeWidth={2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 48 },
  title: { fontSize: 24, fontWeight: "800", letterSpacing: -0.5 },
  search: { flex: 1 },
  dayDot: {
    position: "absolute", top: 2, right: 2, width: 9, height: 9, borderRadius: 5,
  },
  // Bleed to the screen edges so chips scroll under the padding.
  chipScroll: { marginHorizontal: -20, marginTop: 10 },
  chipRow: { flexDirection: "row", gap: 8, paddingHorizontal: 20, paddingVertical: 4 },
  chip: {
    flexDirection: "row", alignItems: "center", gap: 5,
    height: 38, borderRadius: 999, borderWidth: 1, paddingHorizontal: 15,
  },
  chipText: { fontSize: 13.5, fontWeight: "700" },
  dayRow: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 12,
  },
  dayText: { fontSize: 13.5, fontWeight: "600" },
  clearDay: { flexDirection: "row", alignItems: "center", gap: 4 },
  totals: {
    flexDirection: "row", alignItems: "stretch", gap: 16,
    borderWidth: 1, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 14, marginTop: 14,
  },
  totalStat: { flex: 1, minWidth: 0, gap: 3 },
  totalsSep: { width: StyleSheet.hairlineWidth },
  totalLabelRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  totalLabel: { fontSize: 12, fontWeight: "700", flexShrink: 1 },
  totalValue: { fontSize: 16, fontWeight: "800" },
  group: { marginBottom: 18 },
  groupLabel: {
    fontSize: 12, fontWeight: "800", letterSpacing: 0.8,
    textTransform: "uppercase", marginBottom: 8,
  },
  rows: { borderWidth: 1, borderRadius: 20, paddingHorizontal: 14 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 13 },
  rowDisc: {
    width: 38, height: 38, borderRadius: 19,
    alignItems: "center", justifyContent: "center",
  },
  rowTitle: { fontSize: 15, fontWeight: "700" },
  rowTime: { fontSize: 12.5, marginTop: 2 },
  rowAmount: { fontSize: 14.5, fontWeight: "800", maxWidth: "42%" },
});
