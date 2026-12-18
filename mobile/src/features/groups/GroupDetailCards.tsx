/**
 * Shared group-detail cards — Iqub + Iddir use the same three blocks so
 * both detail screens read alike and card gaps stay one rhythm:
 *  - NextCollectionCard: Agenda date panel (same slab/glow language as
 *    AgendaGroupCard) + due-to-pay amount with a TipBubble explainer +
 *    Countdown when the API sent a real future date. No invented dates.
 *  - PoolStepsCard: StepsBar (coin knob, k-format) inside one data card
 *    with full-amount legend rows — replaces the old donut graph card.
 *  - MembersCard: AvatarStack + one dashed avatar-add slot (the loved
 *    pattern), a smaller quieter invite button, optional quiet secondary
 *    action and a footer slot (invite-code CopyChip).
 * Hugeicons only; colours from the Kinetik theme (light + dark).
 */
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react-native";
import { Add01Icon, InformationCircleIcon } from "@hugeicons/core-free-icons";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { AvatarStack, type Person } from "../../components/kinetik/avatar-stack";
import { Countdown } from "../../components/kinetik/countdown";
import { StepsBar } from "../../components/kinetik/steps-bar";
import { TipBubble } from "../../components/kinetik/tip-bubble";
import { Card, StatusPill, formatETB } from "../../components/mesob";

/** k-format for ETB major units: 950 -> "ETB 950", 12500 -> "ETB 12.5K". */
export function kETB(major: number): string {
  const v = Math.abs(Number(major || 0));
  const trim = (n: number) =>
    n >= 100 ? String(Math.round(n)) : String(Math.round(n * 10) / 10).replace(/\.0$/, "");
  if (v >= 1_000_000) return `ETB ${trim(v / 1_000_000)}M`;
  if (v >= 1_000) return `ETB ${trim(v / 1_000)}K`;
  return `ETB ${Math.round(v).toLocaleString("en-US")}`;
}

/* ------------------------------------------------------------------ */
/* Next collection / current period — Agenda panel + countdown + tip  */
/* ------------------------------------------------------------------ */

export interface NextCollectionCardProps {
  /** Eyebrow over the title, e.g. "Next collection". */
  label: string;
  /** Real date from the API; null shows `dateFallback` in the panel. */
  date: Date | null;
  dateFallback: string;
  title: string;
  meta: string;
  /** Label over the amount, e.g. "Due to pay". */
  amountLabel: string;
  amountText: string;
  /** TipBubble sentence explaining the due amount; omit to hide the tip. */
  tip?: string;
  tipLabel?: string;
  countdown?: {
    labels: { days: string; hours: string; minutes: string; seconds: string };
    liveLabel: string;
  };
  /** Extra block under the countdown, e.g. the MonthCalendar. */
  children?: ReactNode;
}

export function NextCollectionCard({
  label, date, dateFallback, title, meta, amountLabel, amountText,
  tip, tipLabel, countdown, children,
}: NextCollectionCardProps) {
  const { colors } = useKinetikTheme();
  const showCountdown = Boolean(
    countdown && date && date.getTime() > Date.now()
  );
  return (
    <Card>
      <View style={styles.row}>
        {/* Agenda date panel: dark slab, blue glow rising from below —
            the same panel as AgendaGroupCard, sized for detail. */}
        <View
          style={styles.panel}
          accessible
          accessibilityLabel={`${label}: ${date ? title : dateFallback}`}
        >
          <View pointerEvents="none" style={styles.glow} />
          <Text style={styles.panelLabel} numberOfLines={2}>
            {label.toUpperCase()}
          </Text>
          <View style={{ flex: 1 }} />
          {date ? (
            <>
              <Text style={styles.panelDate} numberOfLines={1} adjustsFontSizeToFit>
                {date.toLocaleDateString("en-US", { month: "short", day: "numeric" })}
              </Text>
              <Text style={styles.panelWeekday} numberOfLines={1}>
                {date.toLocaleDateString("en-US", { weekday: "long" })}
              </Text>
              <Text style={styles.panelYear}>{date.getFullYear()}</Text>
            </>
          ) : (
            <Text style={styles.panelFallback} numberOfLines={3}>{dateFallback}</Text>
          )}
        </View>

        <View style={styles.body}>
          <View style={styles.labelRow}>
            <Text style={[styles.eyebrow, { color: colors.warning }]} numberOfLines={1}>
              {label.toUpperCase()}
            </Text>
            {tip ? (
              <TipBubble
                content={tip}
                accessibilityLabel={tipLabel ?? amountLabel}
                placement="bottom"
                align="end"
                width={230}
              >
                <HugeiconsIcon
                  icon={InformationCircleIcon}
                  size={18}
                  color={colors.azure}
                  strokeWidth={1.8}
                />
              </TipBubble>
            ) : null}
          </View>
          <Text
            style={[styles.title, { color: colors.text }]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.75}
          >
            {title}
          </Text>
          <Text style={[styles.meta, { color: colors.textMuted }]} numberOfLines={2}>
            {meta}
          </Text>
          <View style={styles.amountRow}>
            <View style={[styles.bar, { backgroundColor: colors.warning }]} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[styles.amountLabel, { color: colors.textMuted }]} numberOfLines={1}>
                {amountLabel}
              </Text>
              <Text
                style={[styles.amount, { color: colors.text }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}
              >
                {amountText}
              </Text>
            </View>
          </View>
        </View>
      </View>

      {showCountdown && date && countdown ? (
        <View style={styles.countdownWrap}>
          <Countdown to={date} labels={countdown.labels} liveLabel={countdown.liveLabel} />
        </View>
      ) : null}
      {children}
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Pool / benefit — StepsBar data card (replaces the donut)           */
/* ------------------------------------------------------------------ */

export interface PoolStepsCardProps {
  /** Eyebrow + StepsBar label, e.g. "Collected". */
  stepsLabel: string;
  /** Collected / premium-so-far in ETB major units. */
  stepsMajor: number;
  /** Pool / benefit goal in ETB major units. */
  goalMajor: number;
  /** Right-hand lines on the bar, e.g. remaining + pool, k-formatted. */
  sideTop?: string;
  sideBottom?: string;
  /** Header eyebrow, e.g. "Total Pool". */
  headerLabel: string;
  /** Full header amount, e.g. "ETB 50,000". */
  headerAmount: string;
  pillLabel?: string;
  pillTone?: "success" | "warning" | "danger" | "neutral";
  legend: { label: string; valueMinor: number; color: string }[];
  /** Footnote under the legend, e.g. the fee note / deficit warning. */
  children?: ReactNode;
}

export function PoolStepsCard({
  stepsLabel, stepsMajor, goalMajor, sideTop, sideBottom,
  headerLabel, headerAmount, pillLabel, pillTone = "neutral", legend, children,
}: PoolStepsCardProps) {
  const { colors } = useKinetikTheme();
  return (
    <Card>
      <View style={styles.poolHead}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[styles.eyebrow, { color: colors.textMuted }]} numberOfLines={1}>
            {headerLabel.toUpperCase()}
          </Text>
          <Text
            style={[styles.poolAmount, { color: colors.text }]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.6}
          >
            {headerAmount}
          </Text>
        </View>
        {pillLabel ? <StatusPill label={pillLabel} tone={pillTone} /> : null}
      </View>

      <StepsBar
        steps={Math.max(0, stepsMajor)}
        goal={Math.max(1, goalMajor)}
        label={stepsLabel.toUpperCase()}
        distance={sideTop}
        climb={sideBottom}
        formatValue={kETB}
      />

      <View style={[styles.legend, { borderTopColor: colors.border }]}>
        {legend.map((row) => (
          <View key={row.label} style={styles.legendRow}>
            <View style={[styles.legendDot, { backgroundColor: row.color }]} />
            <Text style={[styles.legendLabel, { color: colors.text }]} numberOfLines={1}>
              {row.label}
            </Text>
            <Text style={[styles.legendValue, { color: colors.text }]} numberOfLines={1}>
              ETB {formatETB(row.valueMinor, 0)}
            </Text>
          </View>
        ))}
      </View>
      {children}
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Members — avatar stack + avatar-add, quiet invite                  */
/* ------------------------------------------------------------------ */

export interface MembersCardProps {
  title: string;
  countLabel: string;
  people: readonly Person[];
  emptyText?: string;
  /** Dashed avatar-add slot + quiet invite button; omit to hide both. */
  onAdd?: () => void;
  addLabel?: string;
  secondary?: { label: string; icon: IconSvgElement; onPress: () => void };
  /** Footer slot, e.g. the invite-code CopyChip. */
  children?: ReactNode;
}

export function MembersCard({
  title, countLabel, people, emptyText, onAdd, addLabel, secondary, children,
}: MembersCardProps) {
  const { colors } = useKinetikTheme();
  return (
    <Card>
      <View style={styles.membersHead}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>{title}</Text>
        <StatusPill label={countLabel} tone="neutral" />
      </View>

      <View style={styles.stackRow}>
        {people.length > 0 ? (
          <AvatarStack people={people} max={5} size={40} ringColor={colors.surface} />
        ) : null}
        {onAdd ? (
          <Pressable
            onPress={onAdd}
            accessibilityRole="button"
            accessibilityLabel={addLabel}
            style={({ pressed }) => [
              styles.addSlot,
              { borderColor: colors.borderStrong, opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <HugeiconsIcon icon={Add01Icon} size={18} color={colors.azure} strokeWidth={2} />
          </Pressable>
        ) : null}
        {people.length === 0 && emptyText ? (
          <Text style={[styles.meta, styles.emptyText, { color: colors.textMuted }]}>
            {emptyText}
          </Text>
        ) : null}
      </View>

      {onAdd || secondary ? (
        <View style={styles.actionsRow}>
          {onAdd && addLabel ? (
            <Pressable
              onPress={onAdd}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.quietBtn,
                {
                  backgroundColor: colors.surfaceSunken,
                  borderColor: colors.border,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <HugeiconsIcon icon={Add01Icon} size={16} color={colors.azure} strokeWidth={2} />
              <Text style={[styles.quietBtnText, { color: colors.text }]} numberOfLines={1}>
                {addLabel}
              </Text>
            </Pressable>
          ) : null}
          {secondary ? (
            <Pressable
              onPress={secondary.onPress}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.quietBtn,
                {
                  backgroundColor: colors.surfaceSunken,
                  borderColor: colors.border,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <HugeiconsIcon icon={secondary.icon} size={16} color={colors.warning} strokeWidth={1.9} />
              <Text style={[styles.quietBtnText, { color: colors.text }]} numberOfLines={1}>
                {secondary.label}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {children}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 14 },
  // 390px screen: 20+20 page padding, 16+16 card padding -> 318 inner;
  // panel 88 + gap 14 leaves 216 for the body. Nothing overflows.
  panel: {
    width: 88,
    minHeight: 128,
    borderRadius: 18,
    overflow: "hidden",
    backgroundColor: "#101216",
    padding: 12,
  },
  glow: {
    position: "absolute",
    left: -24,
    right: -24,
    bottom: -46,
    height: 92,
    borderRadius: 46,
    backgroundColor: "rgba(43, 107, 239, 0.55)",
  },
  panelLabel: { fontSize: 9.5, fontWeight: "800", letterSpacing: 1.1, color: "rgba(255,255,255,0.62)", lineHeight: 13 },
  panelDate: { fontSize: 23, fontWeight: "800", letterSpacing: -0.6, color: "#FFFFFF" },
  panelWeekday: { fontSize: 12.5, fontWeight: "700", color: "rgba(255,255,255,0.85)", marginTop: 2 },
  panelYear: { fontSize: 11.5, fontWeight: "600", color: "rgba(255,255,255,0.55)", marginTop: 1 },
  panelFallback: { fontSize: 14.5, fontWeight: "800", lineHeight: 19, color: "#FFFFFF" },
  body: { flex: 1, minWidth: 0, paddingVertical: 2 },
  labelRow: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    minHeight: 22,
  },
  eyebrow: { fontSize: 11, fontWeight: "800", letterSpacing: 1.6, flexShrink: 1 },
  title: { fontSize: 19, fontWeight: "800", letterSpacing: -0.4, marginTop: 3 },
  meta: { fontSize: 12.5, lineHeight: 17, marginTop: 3 },
  amountRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 12 },
  bar: { width: 4, alignSelf: "stretch", borderRadius: 2, minHeight: 38 },
  amountLabel: { fontSize: 11.5, fontWeight: "700" },
  amount: { fontSize: 17, fontWeight: "800", letterSpacing: -0.3, marginTop: 1 },
  countdownWrap: { marginTop: 14 },
  poolHead: {
    flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between",
    gap: 12, marginBottom: 12,
  },
  poolAmount: { fontSize: 22, fontWeight: "800", letterSpacing: -0.4, marginTop: 3 },
  legend: { borderTopWidth: 1, marginTop: 12, paddingTop: 4 },
  legendRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 6 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendLabel: { flex: 1, fontSize: 13.5, fontWeight: "600" },
  legendValue: { fontSize: 13.5, fontWeight: "800" },
  membersHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  cardTitle: { fontSize: 16, fontWeight: "800" },
  stackRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 10, marginTop: 12 },
  addSlot: {
    width: 40, height: 40, borderRadius: 20, borderWidth: 1.5,
    borderStyle: "dashed", alignItems: "center", justifyContent: "center",
  },
  emptyText: { flex: 1, minWidth: 140, marginTop: 0 },
  actionsRow: { flexDirection: "row", gap: 10, marginTop: 14 },
  quietBtn: {
    flex: 1, minHeight: 44, borderRadius: 14, borderWidth: 1,
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 7, paddingHorizontal: 12,
  },
  quietBtnText: { fontSize: 13.5, fontWeight: "700" },
});
