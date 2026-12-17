/**
 * Statements — real ledger entries grouped by month with in/out/net.
 * No export endpoint exists, so no fake download button.
 */
import { useMemo } from "react";
import { RefreshControl, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Invoice01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { useKinetikTheme } from "../../../src/lib/kinetik/tokens/theme";
import { EmptyState } from "../../../src/components/kinetik/empty-state";
import { NoticeBar } from "../../../src/components/kinetik/notice-bar";
import { Card, Header, Screen, formatETB } from "../../../src/components/mesob";
import {
  EntriesSkeleton, EntryRow, useLedgerEntries, type Entry,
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

  return (
    <Screen refreshControl={
      <RefreshControl refreshing={isRefetching} onRefresh={() => refetch()} tintColor={colors.azure} />
    }>
      <Header title={t("activity.statements")} subtitle={t("activity.statementsSub")}
        onBack={() => { if (router.canGoBack()) router.back(); }} />
      <NoticeBar tone="neutral" messages={[{ text: t("activity.noExport") }]} />
      <View style={{ height: 16 }} />
      {isLoading ? (
        <EntriesSkeleton rows={4} />
      ) : isError ? (
        <EmptyState title={t("activity.errorTitle")} description={t("activity.errorText")}
          action={{ label: t("common.retry"), onPress: () => refetch() }} />
      ) : !groups.length ? (
        <EmptyState title={t("activity.emptyTitle")} description={t("activity.emptyText")}
          icon={<HugeiconsIcon icon={Invoice01Icon} size={28} color={colors.azure} strokeWidth={1.7} />} />
      ) : (
        <View style={{ gap: 22 }}>
          {groups.map((g) => {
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
                {g.entries.map((e) => <EntryRow key={e.id} entry={e} />)}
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
  summaryRow: { flexDirection: "row", gap: 10 },
  label: { fontSize: 12.5, fontWeight: "700" },
  value: { fontSize: 15.5, fontWeight: "800", marginTop: 4 },
});
