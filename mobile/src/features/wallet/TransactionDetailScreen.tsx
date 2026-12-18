/**
 * Transaction detail — one real ledger/loan entry, nothing invented.
 * Loved Kinetik pieces: WordCascade title, Odometer amount, StatusPill,
 * TipBubble (what in/out means), Timeline facts, CopyChip reference.
 * Fields the server did not send are simply not shown.
 */
import { StyleSheet, Text, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { InformationCircleIcon } from "@hugeicons/core-free-icons";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { CopyChip } from "../../components/kinetik/copy-chip";
import { EmptyState } from "../../components/kinetik/empty-state";
import { Odometer } from "../../components/kinetik/odometer";
import { Timeline, type TimelineEvent } from "../../components/kinetik/timeline";
import { TipBubble } from "../../components/kinetik/tip-bubble";
import { WordCascade } from "../../components/kinetik/word-cascade";
import { Card, PageHeader, Screen, StatusPill, formatETB } from "../../components/mesob";
import { useT } from "../../i18n";
import { entryDateLabel, entryIcon, entryTitleKey, type Entry } from "./TransactionList";

export function TransactionDetailScreen({
  entry, onBack,
}: {
  entry: Entry | null;
  onBack: () => void;
}) {
  const t = useT();
  const { colors } = useKinetikTheme();

  if (!entry || !Number.isFinite(entry.amount_minor)) {
    return (
      <Screen>
        <PageHeader title={t("activity.detailTitle")} onBack={onBack} />
        <EmptyState title={t("activity.detailMissing")} description={t("activity.detailMissingText")} />
      </Screen>
    );
  }

  const credit = entry.direction === "C";
  const title = entry.counterparty || t(entryTitleKey(entry));
  const when = entryDateLabel(entry.created_at, t("common.today"));
  const currency = entry.currency || "ETB";

  const facts: TimelineEvent[] = [
    {
      key: "recorded",
      title: t("activity.detailRecorded"),
      time: when,
      description: credit ? t("common.received") : t("common.sent"),
      state: "done",
    },
    {
      key: "type",
      title: t("activity.detailType"),
      time: "",
      description: t(entryTitleKey(entry)),
      state: "done",
    },
  ];
  if (entry.counterparty) {
    facts.push({
      key: "counterparty",
      title: t("activity.detailCounterparty"),
      time: "",
      description: entry.counterparty,
      state: "done",
    });
  }
  facts.push({
    key: "currency",
    title: t("activity.detailCurrency"),
    time: "",
    description: currency,
    state: "done",
  });

  return (
    <Screen contentStyle={{ paddingBottom: 140 }}>
      <PageHeader title={t("activity.detailTitle")} onBack={onBack} />

      <Card style={styles.hero}>
        <View style={styles.heroTop}>
          <View style={[styles.iconWrap, { backgroundColor: credit ? colors.azureSoft : colors.emberSoft }]}>
            <HugeiconsIcon icon={entryIcon(entry.type, credit)} size={24}
              color={credit ? colors.azure : colors.text} strokeWidth={1.8} />
          </View>
          <StatusPill label={credit ? t("common.received") : t("common.sent")}
            tone={credit ? "success" : "neutral"} />
          <View style={{ flex: 1 }} />
          <TipBubble
            content={credit ? t("activity.detailTipIn") : t("activity.detailTipOut")}
            accessibilityLabel={t("activity.detailAbout")}
            hintLabel={t("common.showTip")}
            placement="bottom"
            align="end"
          >
            <HugeiconsIcon icon={InformationCircleIcon} size={22} color={colors.textMuted} strokeWidth={1.8} />
          </TipBubble>
        </View>

        <WordCascade text={title} style={[styles.title, { color: colors.text }]} />
        {when ? <Text style={[styles.when, { color: colors.textMuted }]}>{when}</Text> : null}

        <View style={styles.amountRow}>
          <Text style={[styles.sign, { color: credit ? colors.success : colors.text }]}>
            {credit ? "+" : "−"}{currency}
          </Text>
          <Odometer
            value={Math.abs(entry.amount_minor) / 100}
            decimals={2}
            style={{ color: credit ? colors.success : colors.text, fontSize: 40, fontWeight: "800" }}
          />
        </View>
        <Text style={[styles.amountA11y, { color: colors.textMuted }]}>
          {credit ? "+" : "−"}{currency} {formatETB(Math.abs(entry.amount_minor))}
        </Text>
      </Card>

      <Card style={{ marginTop: 14 }}>
        <Timeline events={facts} playKey={entry.id || entry.created_at} />
      </Card>

      {entry.id ? (
        <View style={{ marginTop: 14, gap: 8 }}>
          <Text style={[styles.refLabel, { color: colors.textMuted }]}>
            {t("activity.detailReference")}
          </Text>
          <CopyChip
            value={entry.id}
            label={t("activity.detailReference")}
            onCopy={(v) => Clipboard.setStringAsync(v)}
          />
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { padding: 20, gap: 6 },
  heroTop: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 8 },
  iconWrap: { width: 48, height: 48, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 24, fontWeight: "800", letterSpacing: -0.4 },
  when: { fontSize: 13.5, fontWeight: "600" },
  amountRow: { flexDirection: "row", alignItems: "baseline", gap: 8, marginTop: 14, flexWrap: "wrap" },
  sign: { fontSize: 20, fontWeight: "800" },
  amountA11y: { fontSize: 12.5, fontWeight: "600" },
  refLabel: { fontSize: 12, fontWeight: "800", letterSpacing: 0.8, textTransform: "uppercase" },
});
