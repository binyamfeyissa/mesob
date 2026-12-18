/**
 * Group card — 100% Kinetik UI "Agenda Card" (MIT, https://kinetik-ui.dev,
 * registry r/agenda-card.json), Mesob content in its exact slots:
 * night panel (46%, minHeight 200, radius 24, padding 16) lit from below
 * by the exact blue gradient (yellow variant for Iddir), big figure on
 * top, label at the bottom; beside it the uppercase heading, then rows
 * with 3pt colour bars sliding in; 48pt glowing circle bottom-right
 * (chevron instead of the original plus). Dark mode is exact Kinetik
 * night; light mode adapts the card surface/text (light surface, dark
 * text) while the gradient panel + layout stay exact. All text auto-shrinks to fit — long names and 1,000,000+
 * amounts never wrap, crop or overflow, even on small phones with
 * large system fonts.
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
import { HugeiconsIcon } from "@hugeicons/react-native";
import { ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { gradient } from "../../lib/kinetik/tokens/gradient";
import { glow, palettes, withAlpha } from "../../lib/kinetik/tokens/tokens";
import { useReduceMotion } from "../../lib/kinetik/hooks/use-reduce-motion";
import { spring } from "../../lib/kinetik/motion/motion";
import { formatETB } from "../../components/mesob";

// Kinetik Agenda Card event-bar tones, in order.
const TONES = ["hsl(224, 90%, 62%)", "hsl(272, 72%, 62%)", "hsl(188, 80%, 50%)"];
// Exact registry gradient for Iqub; the same stops in yellow for Iddir.
const GRADIENTS = {
  blue: "linear-gradient(180deg, hsl(226, 32%, 6%) 0%, hsl(226, 34%, 8%) 42%, hsl(222, 78%, 42%) 82%, hsl(214, 95%, 72%) 100%)",
  yellow:
    "linear-gradient(180deg, hsl(42, 32%, 6%) 0%, hsl(42, 34%, 8%) 42%, hsl(38, 85%, 40%) 82%, hsl(45, 95%, 60%) 100%)",
} as const;
const PANEL_BG = { blue: "hsl(226, 32%, 6%)", yellow: "hsl(42, 32%, 6%)" } as const;
const FAB_BORDER = { blue: "#7AB2FF", yellow: "#FFC857" } as const;

export interface AgendaGroupCardProps {
  name: string;
  /** Kind label in the heading, e.g. "Iqub" / "Iddir" (uppercased). */
  kindLabel: string;
  /** Iqub = exact Kinetik blue gradient; Iddir = yellow. */
  variant: "blue" | "yellow";
  statusLabel: string;
  statusTone: "success" | "warning" | "danger" | "neutral";
  /** Pool payout in minor units; null renders "—". */
  amountMinor: number | null;
  /** Bottom panel label, e.g. "Pool payout". */
  amountLabel: string;
  /** First bar row, e.g. "20 Members" / "Weekly cycle". */
  metaTitle: string;
  metaSubtitle: string;
  /** Second bar row, e.g. "Next Collection" / "Waiting to start" or date. */
  nextTitle: string;
  nextSubtitle: string;
  /** Optional action row under the card body (Iddir pay / claim). */
  footer?: ReactNode;
  index?: number;
  onPress: () => void;
}

export function AgendaGroupCard({
  name, kindLabel, variant, statusLabel, statusTone,
  amountMinor, amountLabel, metaTitle, metaSubtitle,
  nextTitle, nextSubtitle, footer, index = 0, onPress,
}: AgendaGroupCardProps) {
  const theme = useKinetikTheme();
  const { radius, space, font } = theme;
  const dark = theme.scheme === "dark";
  // Dark: exact Kinetik night palette. Light: Mesob light surface/text.
  const colors = dark ? palettes.dark : theme.colors;
  const panelColors = palettes.dark; // gradient panel text stays light
  const reduced = useReduceMotion();

  const light = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (!reduced) light.set(withTiming(1, { duration: 900 }));
  }, [reduced, light]);
  const glowStyle = useAnimatedStyle(() => ({
    opacity: light.get(),
    transform: [{ translateY: (1 - light.get()) * 30 }],
  }));

  const dotColor =
    statusTone === "success" ? colors.success
    : statusTone === "warning" ? colors.warning
    : statusTone === "danger" ? colors.danger
    : colors.textSubtle;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${statusLabel}, ${amountLabel} ${
        amountMinor != null ? `ETB ${formatETB(amountMinor, 0)}` : "—"
      }, ${nextTitle} ${nextSubtitle}`}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: dark ? "hsl(224, 20%, 14%)" : colors.surface,
          borderColor: dark ? withAlpha(colors.highlight, 0.08) : colors.border,
          borderRadius: radius.xl + 4,
          padding: space[3],
        },
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.body, { gap: space[4] }]}>
        {/* Agenda panel: ETB + big pool payout, label at the bottom. */}
        <View
          accessible
          accessibilityLabel={`${amountLabel}: ${
            amountMinor != null ? `ETB ${formatETB(amountMinor, 0)}` : "—"
          }`}
          style={[
            styles.panel,
            { borderRadius: radius.xl - 4, padding: space[4], backgroundColor: PANEL_BG[variant] },
          ]}
        >
          <Animated.View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, gradient(GRADIENTS[variant]), glowStyle]}
          />
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
            style={{
              color: withAlpha(panelColors.highlight, 0.62),
              fontSize: font.size.lg,
              fontWeight: font.weight.semibold,
              letterSpacing: 0.6,
            }}
          >
            ETB
          </Text>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.4}
            style={{
              color: panelColors.highlight,
              fontSize: font.size["3xl"],
              fontWeight: font.weight.semibold,
              letterSpacing: font.tracking.tight,
            }}
          >
            {amountMinor != null ? formatETB(amountMinor, 0) : "—"}
          </Text>
          <View style={styles.push} />
          <Text
            numberOfLines={2}
            adjustsFontSizeToFit
            minimumFontScale={0.65}
            style={{
              color: panelColors.highlight,
              fontSize: font.size.lg,
              fontWeight: font.weight.semibold,
              textShadowColor: "rgba(0,0,0,0.45)",
              textShadowOffset: { width: 0, height: 1 },
              textShadowRadius: 6,
            }}
          >
            {amountLabel}
          </Text>
        </View>

        {/* Heading + name + colour-bar rows beside the panel. */}
        <View style={[styles.list, { gap: space[2], paddingTop: space[2] }]}>
          <View style={styles.headingRow}>
            <View style={[styles.dot, { backgroundColor: dotColor }]} />
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.6}
              style={{
                flexShrink: 1,
                color: colors.textMuted,
                fontSize: font.size.sm,
                letterSpacing: 0.6,
              }}
            >
              {`${statusLabel}  •  ${kindLabel}`.toUpperCase()}
            </Text>
          </View>
          <Text
            numberOfLines={2}
            adjustsFontSizeToFit
            minimumFontScale={0.55}
            style={{
              color: colors.text,
              fontSize: font.size["2xl"],
              fontWeight: font.weight.bold,
              letterSpacing: font.tracking.tight,
            }}
          >
            {name}
          </Text>
          <BarRow
            tone={TONES[0]!}
            title={metaTitle}
            subtitle={metaSubtitle}
            delay={reduced ? 0 : Math.min(index, 6) * 90 + 160}
            textColor={colors.text}
            subColor={colors.textSubtle}
          />
          <BarRow
            tone={TONES[1]!}
            title={nextTitle}
            subtitle={nextSubtitle}
            delay={reduced ? 0 : Math.min(index, 6) * 90 + 270}
            reserveFab
            textColor={colors.text}
            subColor={colors.textSubtle}
          />
        </View>
      </View>

      {footer ? <View style={styles.footer}>{footer}</View> : null}

      {/* Kinetik round button, chevron instead of plus. */}
      <View
        pointerEvents="none"
        style={[
          styles.fab,
          footer ? { bottom: 70 } : null,
          {
            backgroundColor: colors.surface,
            borderColor: withAlpha(FAB_BORDER[variant], 0.55),
            boxShadow: glow(FAB_BORDER[variant]),
          },
        ]}
      >
        <HugeiconsIcon icon={ArrowRight01Icon} size={22} color={dark ? colors.highlight : colors.text} strokeWidth={2.2} />
      </View>
    </Pressable>
  );
}

function BarRow({
  tone, title, subtitle, delay, reserveFab = false, textColor, subColor,
}: {
  tone: string;
  title: string;
  subtitle: string;
  delay: number;
  /** Keep text clear of the glowing chevron circle. */
  reserveFab?: boolean;
  textColor: string;
  subColor: string;
}) {
  const { font } = useKinetikTheme();
  const reduced = useReduceMotion();
  const enter = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (!reduced) enter.set(withDelay(delay, withSpring(1, spring("smooth"))));
  }, [delay, reduced, enter]);
  const style = useAnimatedStyle(() => ({
    opacity: enter.get(),
    transform: [{ translateX: (1 - enter.get()) * 16 }],
  }));

  return (
    <Animated.View style={[styles.row, reserveFab && styles.rowFab, style]}>
      <View style={[styles.bar, { backgroundColor: tone }]} />
      <View style={styles.grow}>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
          style={{ color: textColor, fontSize: font.size.md + 1 }}
        >
          {title}
        </Text>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
          style={{
            color: subColor,
            fontSize: font.size.sm,
            fontVariant: ["tabular-nums"],
          }}
        >
          {subtitle}
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1 },
  pressed: { opacity: 0.94, transform: [{ scale: 0.99 }] },
  body: { flexDirection: "row" },
  panel: { width: "46%", minHeight: 200, overflow: "hidden" },
  push: { flex: 1 },
  list: { flex: 1, minWidth: 0 },
  headingRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  dot: { width: 9, height: 9, borderRadius: 5, flexShrink: 0 },
  row: { flexDirection: "row", gap: 12, minHeight: 44, alignItems: "stretch" },
  rowFab: { paddingRight: 54 },
  bar: { width: 3, borderRadius: 2, overflow: "hidden", flexShrink: 0 },
  grow: { flex: 1, minWidth: 0, justifyContent: "center" },
  footer: { marginTop: 12 },
  fab: {
    position: "absolute",
    right: 14,
    bottom: 14,
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
});
