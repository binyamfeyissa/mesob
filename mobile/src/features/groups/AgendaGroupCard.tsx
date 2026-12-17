/**
 * Agenda-style group card — shared by Home "My Groups", the Iqub list and
 * the Iddir list so a group looks the same everywhere.
 *
 * Adapted from Kinetik UI "Agenda Card" (MIT, https://kinetik-ui.dev):
 * a dark date panel lit from below by a blue glow, the date set big with
 * the weekday under it, and the detail rows sliding in beside it. Mesob
 * changes: the panel carries the group's next collection / due date (or
 * an honest fallback when the API sends no date), the rows carry name,
 * status, amount and members. No progress bar, no invented dates, no
 * invented member names — the Avatar Stack only renders real names the
 * API sent; otherwise the real member count is shown as text.
 */
import { useEffect, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react-native";
import { ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { useReduceMotion } from "../../lib/kinetik/hooks/use-reduce-motion";
import { spring } from "../../lib/kinetik/motion/motion";
import { AvatarStack, type Person } from "../../components/kinetik/avatar-stack";
import { StatusPill, formatETB } from "../../components/mesob";

export interface AgendaGroupCardProps {
  name: string;
  /** Small kind label over the name, e.g. "Iqub" / "Iddir". */
  kindLabel: string;
  kindIcon: IconSvgElement;
  /** Accent for the kind icon and the agenda colour bar. */
  accent: string;
  accentSoft: string;
  statusLabel: string;
  statusTone: "success" | "warning" | "danger" | "neutral";
  /** Label over the date panel, e.g. "Next collection". */
  dateLabel: string;
  /** Real next date from the API; null shows `dateFallback` instead. */
  date: Date | null;
  /** Honest text for the panel when there is no date, e.g. "Waiting to start". */
  dateFallback: string;
  /** Amount in minor units; null renders "—". */
  amountMinor: number | null;
  amountLabel: string;
  /** One honest meta line: members · frequency · leader. */
  meta: string;
  /** Real member names from the API only; empty hides the stack. */
  people?: readonly Person[];
  /** Extra honest line under the amount, e.g. "3 of 10 paid" / benefit. */
  extraText?: string;
  /** Optional action row (Iddir pay premium / file claim). */
  footer?: ReactNode;
  index?: number;
  onPress: () => void;
}

export function AgendaGroupCard({
  name, kindLabel, kindIcon, accent, accentSoft, statusLabel, statusTone,
  dateLabel, date, dateFallback, amountMinor, amountLabel, meta,
  people = [], extraText, footer, index = 0, onPress,
}: AgendaGroupCardProps) {
  const { colors } = useKinetikTheme();
  const reduced = useReduceMotion();

  // Agenda rows slide in one after another; the panel glow lights up.
  const enter = useSharedValue(reduced ? 1 : 0);
  const light = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (reduced) return;
    enter.set(withDelay(Math.min(index, 6) * 90, withSpring(1, spring("smooth"))));
    light.set(withTiming(1, { duration: 900 }));
  }, [enter, light, index, reduced]);
  const enterStyle = useAnimatedStyle(() => ({
    opacity: enter.get(),
    transform: [{ translateX: (1 - enter.get()) * 16 }],
  }));
  const glowStyle = useAnimatedStyle(() => ({
    opacity: light.get(),
    transform: [{ translateY: (1 - light.get()) * 22 }],
  }));

  const dateBig = date
    ? date.toLocaleDateString("en-US", { month: "short", day: "numeric" })
    : null;
  const weekday = date
    ? date.toLocaleDateString("en-US", { weekday: "long" })
    : null;
  const year = date ? String(date.getFullYear()) : null;

  return (
    <Animated.View style={enterStyle}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${name}, ${dateLabel} ${dateBig ?? dateFallback}`}
        style={({ pressed }) => [
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
          pressed && styles.pressed,
        ]}
      >
        <View style={styles.row}>
          {/* Agenda date panel: dark slab, blue glow rising from below. */}
          <View style={styles.panel} accessible accessibilityLabel={`${dateLabel}: ${dateBig ?? dateFallback}`}>
            <Animated.View pointerEvents="none" style={[styles.glow, glowStyle]} />
            <Text style={styles.panelLabel} numberOfLines={2}>
              {dateLabel.toUpperCase()}
            </Text>
            <View style={{ flex: 1 }} />
            {dateBig ? (
              <>
                <Text style={styles.panelDate} numberOfLines={1} adjustsFontSizeToFit>
                  {dateBig}
                </Text>
                <Text style={styles.panelWeekday} numberOfLines={1}>{weekday}</Text>
                <Text style={styles.panelYear}>{year}</Text>
              </>
            ) : (
              <Text style={styles.panelFallback} numberOfLines={3}>{dateFallback}</Text>
            )}
          </View>

          {/* Detail rows beside the panel. */}
          <View style={styles.body}>
            <View style={styles.topRow}>
              <View style={[styles.kindIcon, { backgroundColor: accentSoft }]}>
                <HugeiconsIcon icon={kindIcon} size={17} color={accent} strokeWidth={1.9} />
              </View>
              <Text style={[styles.kindLabel, { color: colors.textMuted }]} numberOfLines={1}>
                {kindLabel}
              </Text>
              <View style={{ flex: 1 }} />
              <StatusPill label={statusLabel} tone={statusTone} />
            </View>

            <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
              {name}
            </Text>
            <Text style={[styles.meta, { color: colors.textMuted }]} numberOfLines={1}>
              {meta}
            </Text>

            <View style={styles.amountRow}>
              {/* Agenda colour bar — static accent, never a progress fill. */}
              <View style={[styles.bar, { backgroundColor: accent }]} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.amountLabel, { color: colors.textMuted }]} numberOfLines={1}>
                  {amountLabel}
                </Text>
                <Text style={[styles.amount, { color: colors.text }]} numberOfLines={1}>
                  {amountMinor != null ? `ETB ${formatETB(amountMinor, 0)}` : "—"}
                </Text>
                {extraText ? (
                  <Text style={[styles.extra, { color: colors.textMuted }]} numberOfLines={1}>
                    {extraText}
                  </Text>
                ) : null}
              </View>
              <HugeiconsIcon icon={ArrowRight01Icon} size={17} color={colors.textSubtle} strokeWidth={2} />
            </View>

            {people.length > 0 ? (
              <View style={styles.peopleRow}>
                <AvatarStack people={people} max={4} size={28} ringColor={colors.surface} />
              </View>
            ) : null}
          </View>
        </View>

        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 24, borderWidth: 1, padding: 12 },
  pressed: { opacity: 0.92, transform: [{ scale: 0.99 }] },
  row: { flexDirection: "row", gap: 12 },
  // 390px screen: 20+20 page padding, 12+12 card padding -> 326 inner;
  // panel 92 + gap 12 leaves 222 for the body. Nothing overflows.
  panel: {
    width: 92,
    minHeight: 132,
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
  panelDate: { fontSize: 24, fontWeight: "800", letterSpacing: -0.6, color: "#FFFFFF" },
  panelWeekday: { fontSize: 12.5, fontWeight: "700", color: "rgba(255,255,255,0.85)", marginTop: 2 },
  panelYear: { fontSize: 11.5, fontWeight: "600", color: "rgba(255,255,255,0.55)", marginTop: 1 },
  panelFallback: { fontSize: 14.5, fontWeight: "800", lineHeight: 19, color: "#FFFFFF" },
  body: { flex: 1, minWidth: 0, paddingVertical: 2 },
  topRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  kindIcon: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  kindLabel: { fontSize: 12, fontWeight: "700", flexShrink: 1 },
  name: { fontSize: 16.5, fontWeight: "800", letterSpacing: -0.3, marginTop: 8 },
  meta: { fontSize: 12.5, marginTop: 2 },
  amountRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 12 },
  bar: { width: 4, alignSelf: "stretch", borderRadius: 2, minHeight: 38 },
  amountLabel: { fontSize: 11.5, fontWeight: "700" },
  amount: { fontSize: 17, fontWeight: "800", letterSpacing: -0.3, marginTop: 1 },
  extra: { fontSize: 12, marginTop: 2 },
  peopleRow: { marginTop: 10 },
  footer: { marginTop: 12 },
});
