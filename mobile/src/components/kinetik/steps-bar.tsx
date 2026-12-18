/**
 * Steps Bar — adapted from Kinetik UI (kinetik-ui.dev/r/steps-bar.json,
 * fetched 2026-12-18) for Mesob money goals (loan repayment, Iqub/Iddir
 * pool). One component, three caller shapes merged from Areas A/B/C:
 *
 * - Money goal (A): `label` + `total` + `paid` (+ `remaining`,
 *   `paidLabel`/`remainingLabel`, `currency`) — headline counts up to the
 *   total, paid / remaining lines on the right, own card by default.
 * - Loan (B): `steps` (paid) + `goal` (total) with a pre-formatted
 *   `valueLabel` headline, `sideLines` on the right, a `knobGlyph`
 *   (e.g. "$") inside the knob, and `card={false}` to sit bare inside a
 *   host card.
 * - Group (C): `steps` + `goal` with `distance`/`climb` side lines and
 *   `formatValue` formatting the headline and the scale ticks; the knob
 *   is a Hugeicons coin (money context, no wrong-currency dollar sign)
 *   with a gold glow, and there is no card chrome unless `card` is set.
 *
 * The bar fills azure→sky→success while the knob rides its front; it
 * stops once the goal is reached. Colours read the Mesob/Kinetik theme
 * (dark grey + light both work); the headline uses the Geist font family
 * for the active language. Scale ticks are k-format (0 · 25k · 50k)
 * unless `formatValue` overrides them.
 */
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { HugeiconsIcon } from '@hugeicons/react-native';
import { Coins01Icon } from '@hugeicons/core-free-icons';

import { useCountUp } from '../../lib/kinetik/hooks/use-count-up';
import { useReduceMotion } from '../../lib/kinetik/hooks/use-reduce-motion';
import { easings, spring } from '../../lib/kinetik/motion/motion';
import { gradient } from '../../lib/kinetik/tokens/gradient';
import { useKinetikTheme } from '../../lib/kinetik/tokens/theme';
import { fontFamilyForWeight } from '../../theme/fonts';
import { useLanguageStore } from '../../i18n';

export type StepsBarProps = {
  /** Progress so far (B/C), in major units for money. Defaults to `paid`. */
  steps?: number;
  /** Goal (B/C). Defaults to `total`, then 10000. */
  goal?: number;
  /** Goal/total in major units (A), e.g. 50000. Alias of `goal`. */
  total?: number;
  /** Paid so far in major units (A). Alias of `steps`. */
  paid?: number;
  /** Remaining in major units (A); defaults to max(total - paid, 0). */
  remaining?: number;
  /** Label over the headline (already translated). Defaults to "STEPS". */
  label?: string;
  /** Pre-formatted headline (B), e.g. the total loan "ETB 12,500". */
  valueLabel?: string;
  /** Right-hand lines (B), e.g. paid / remaining, replacing distance/climb. */
  sideLines?: readonly string[];
  /** Distance / top side line (C), e.g. "4.2 KM". */
  distance?: string;
  /** Climb / bottom side line (C), e.g. "9 FLOORS". */
  climb?: string;
  /** Right-hand line labels (A, already translated), e.g. "Paid" / "Remaining". */
  paidLabel?: string;
  remainingLabel?: string;
  /** Currency prefix for amounts (A). Defaults to "ETB ". */
  currency?: string;
  /**
   * Formats the headline count and the scale ticks (C). Money callers
   * pass a k-format ETB formatter. Ignored for the headline when
   * `valueLabel` is given.
   */
  formatValue?: (value: number) => string;
  /** Glyph inside the knob (B), e.g. "$", instead of the coin. */
  knobGlyph?: string;
  /**
   * Own card chrome (B). Defaults to true for the A money-goal shape
   * (`total` given), false otherwise so the bar sits inside a host card
   * without a double frame.
   */
  card?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

const TRACK_H = 26;
const KNOB = 24;

/** 1000 as "1k", 50000 as "50k", 2500 as "2.5k", 1500000 as "1.5m", 999 as "999". */
export function compactCount(value: number): string {
  const abs = Math.abs(value);
  if (abs < 1000) return String(Math.round(value));
  if (abs < 1_000_000) {
    const k = value / 1000;
    return `${Number.isInteger(k) ? k : k.toFixed(1)}k`;
  }
  const m = value / 1_000_000;
  return `${Number.isInteger(m) ? m : m.toFixed(1)}m`;
}

/** Area A name kept for anyone porting that shape. */
export const formatCompactK = compactCount;

export function StepsBar({
  steps,
  goal,
  total,
  paid,
  remaining,
  label = 'STEPS',
  valueLabel,
  sideLines,
  distance,
  climb,
  paidLabel,
  remainingLabel,
  currency = 'ETB ',
  formatValue,
  knobGlyph,
  card,
  accessibilityLabel,
  style,
}: StepsBarProps) {
  const { colors, font, radius, shadow } = useKinetikTheme();
  const lang = useLanguageStore((s) => s.lang);
  const reduced = useReduceMotion();
  const [width, setWidth] = useState(0);

  const safeGoal = Math.max(0, goal ?? total ?? 10000);
  const rawSteps = steps ?? paid ?? 0;
  const safeSteps = Math.max(0, Math.min(rawSteps, safeGoal || rawSteps));
  const left = remaining ?? Math.max(0, safeGoal - safeSteps);
  const share = safeGoal > 0 ? Math.max(0, Math.min(1, safeSteps / safeGoal)) : 0;
  const walking = share < 1 && !reduced;
  const withCard = card ?? total !== undefined;

  // A shape counts the headline up to the total; B/C count up to steps.
  const countTarget = total !== undefined && steps === undefined ? safeGoal : safeSteps;
  const shown = Math.round(useCountUp(countTarget, { instant: reduced }));
  const moneyFmt = (v: number) => `${currency}${v.toLocaleString('en-US')}`;
  const fmt = formatValue ?? (total !== undefined ? moneyFmt : undefined);
  const headline = valueLabel ?? (fmt ? fmt(shown) : shown.toLocaleString('en-US'));

  const at = useSharedValue(reduced ? share : 0);
  const stride = useSharedValue(0);

  useEffect(() => {
    at.set(reduced ? share : withSpring(share, spring('smooth')));
  }, [share, reduced, at]);

  useEffect(() => {
    if (!walking) {
      stride.set(0);
      return;
    }
    stride.set(withRepeat(withTiming(1, { duration: 420, easing: easings.inOut }), -1, true));
  }, [walking, stride]);

  const fill = useAnimatedStyle(() => ({
    width: KNOB + at.get() * Math.max(0, width - KNOB),
  }));
  const knob = useAnimatedStyle(() => ({
    transform: [{ translateX: at.get() * Math.max(0, width - KNOB) }],
  }));
  const rider = useAnimatedStyle(() => ({
    transform: [{ translateY: -stride.get() * 1.5 }, { rotate: `${(stride.get() - 0.5) * 12}deg` }],
  }));

  const small = {
    color: colors.textMuted,
    fontSize: font.size.xs + 1,
    fontWeight: font.weight.medium,
  } as const;
  const sideValue: TextStyle = {
    color: colors.text,
    fontWeight: font.weight.bold,
    fontVariant: ['tabular-nums'],
  };
  const plainSide =
    sideLines ?? [distance, climb].filter((line): line is string => !!line);
  const moneySide =
    plainSide.length === 0 && (paidLabel || remainingLabel)
      ? [
          paidLabel ? { label: paidLabel, value: (fmt ?? moneyFmt)(safeSteps) } : undefined,
          remainingLabel ? { label: remainingLabel, value: (fmt ?? moneyFmt)(left) } : undefined,
        ].filter((line): line is { label: string; value: string } => !!line)
      : [];

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={
        accessibilityLabel ??
        [
          `${headline} ${label}`,
          ...plainSide,
          ...moneySide.map((line) => `${line.label} ${line.value}`),
        ]
          .filter(Boolean)
          .join(', ')
      }
      accessibilityValue={{ min: 0, max: safeGoal, now: safeSteps }}
      style={[
        styles.root,
        withCard
          ? {
              backgroundColor: colors.surfaceRaised,
              borderColor: colors.border,
              borderWidth: 1,
              borderRadius: radius.xl,
              boxShadow: shadow.md,
              padding: 16,
            }
          : { padding: 0 },
        style,
      ]}
    >
      <View style={styles.head}>
        <View style={styles.headMain}>
          <Text
            style={{
              color: colors.azure,
              fontSize: font.size.xs,
              fontWeight: font.weight.bold,
              letterSpacing: 0.6,
              textTransform: 'uppercase',
            }}
          >
            {label}
          </Text>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
            style={{
              color: colors.text,
              fontSize: font.size.xl,
              fontFamily: fontFamilyForWeight(700, lang),
              fontVariant: ['tabular-nums'],
            }}
          >
            {headline}
          </Text>
        </View>
        <View style={styles.side}>
          {plainSide.map((line, i) => (
            <Text key={`${line}-${i}`} style={small} numberOfLines={1}>
              {line}
            </Text>
          ))}
          {moneySide.map((line) => (
            <Text key={line.label} style={small} numberOfLines={1}>
              {line.label} <Text style={sideValue}>{line.value}</Text>
            </Text>
          ))}
        </View>
      </View>

      <View
        testID="steps-bar-track"
        style={[styles.track, { backgroundColor: colors.track }]}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      >
        <Animated.View
          style={[
            styles.fill,
            gradient(
              `linear-gradient(90deg, ${colors.azure} 0%, ${colors.sky} 62%, ${colors.success} 100%)`,
            ),
            fill,
          ]}
        />
        <Animated.View
          style={[
            styles.knob,
            knobGlyph
              ? { backgroundColor: colors.azure }
              : { backgroundColor: colors.warning, boxShadow: '0px 0px 12px rgba(255, 200, 87, 0.55)' },
            knob,
          ]}
        >
          <Animated.View style={rider}>
            {knobGlyph ? (
              <Text
                style={{
                  color: colors.onAzure,
                  fontSize: 14,
                  fontWeight: font.weight.bold,
                  lineHeight: 16,
                }}
              >
                {knobGlyph}
              </Text>
            ) : (
              <HugeiconsIcon icon={Coins01Icon} size={15} color="#1A1200" strokeWidth={2} />
            )}
          </Animated.View>
        </Animated.View>
      </View>

      <View style={styles.scale}>
        {[0, safeGoal / 2, safeGoal].map((tick, i) => (
          <Text
            key={`${tick}-${i}`}
            style={{ color: colors.textSubtle, fontSize: font.size.xs - 2, fontVariant: ['tabular-nums'] }}
          >
            {formatValue ? formatValue(tick) : compactCount(tick)}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { width: '100%', alignSelf: 'center', gap: 8 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12 },
  headMain: { flexShrink: 1 },
  side: { alignItems: 'flex-end', gap: 2, flexShrink: 1 },
  track: {
    height: TRACK_H,
    borderRadius: TRACK_H / 2,
    justifyContent: 'center',
  },
  fill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: TRACK_H / 2,
  },
  knob: {
    position: 'absolute',
    left: 0,
    width: KNOB,
    height: KNOB,
    borderRadius: KNOB / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scale: { flexDirection: 'row', justifyContent: 'space-between' },
});
