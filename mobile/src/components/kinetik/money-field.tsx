import { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { HugeiconsIcon } from '@hugeicons/react-native';
import { Cancel01Icon, Edit02Icon } from '@hugeicons/core-free-icons';

import { useHaptic } from '../../lib/kinetik/hooks/use-haptic';
import { useReduceMotion } from '../../lib/kinetik/hooks/use-reduce-motion';
import { durations, easings, spring } from '../../lib/kinetik/motion/motion';
import { useKinetikTheme } from '../../lib/kinetik/tokens/theme';

export type MoneyFieldProps = {
  /** The amount in minor units: santim for birr, cents for dollars. */
  value: number;
  onChangeValue: (minor: number) => void;
  /** Names the field for screen readers, e.g. "Amount to send". */
  label: string;
  /** Written before the amount. Defaults to "$". */
  currency?: string;
  /** Digits after the decimal separator. Defaults to 2. */
  fractionDigits?: number;
  /** Defaults to ",". */
  groupSeparator?: string;
  /** Defaults to ".". */
  decimalSeparator?: string;
  /** Largest amount in minor units. Defaults to 99,999,999 (999,999.99). */
  max?: number;
  /** A tick per typed digit. Defaults to true. */
  haptics?: boolean;
  /** False renders a fixed amount: no keyboard, no edit affordance. */
  editable?: boolean;
  autoFocus?: boolean;
  /** Optional quick-pick amounts in minor units, shown as chips below. */
  quickAmounts?: readonly number[];
  /** Validation message shown under the field; also turns the border red. */
  error?: string;
  /** Style for the amount; the size auto-shrinks so long amounts fit. */
  textStyle?: StyleProp<TextStyle>;
  testID?: string;
  style?: StyleProp<ViewStyle>;
};

type Kind = 'digit' | 'group' | 'decimal';
type Glyph = { ch: string; kind: Kind; fraction: boolean };

/** Formats minor units into glyphs, without the currency sign. */
export function formatMinor(
  minor: number,
  fractionDigits = 2,
  groupSeparator = ',',
  decimalSeparator = '.',
): Glyph[] {
  const digits = String(Math.max(0, Math.floor(minor))).padStart(fractionDigits + 1, '0');
  const whole = digits.slice(0, digits.length - fractionDigits) || '0';
  const fraction = fractionDigits > 0 ? digits.slice(-fractionDigits) : '';
  const out: Glyph[] = [];
  for (let i = 0; i < whole.length; i++) {
    if (i > 0 && (whole.length - i) % 3 === 0) {
      out.push({ ch: groupSeparator, kind: 'group', fraction: false });
    }
    out.push({ ch: whole[i]!, kind: 'digit', fraction: false });
  }
  if (fraction) {
    out.push({ ch: decimalSeparator, kind: 'decimal', fraction: true });
    for (const ch of fraction) out.push({ ch, kind: 'digit', fraction: true });
  }
  return out;
}

/**
 * Parses what the user typed as MAJOR units into minor units, so typing
 * "500" means ETB 500.00 (50000 minor), "500.5" means 50050, and deleting
 * behaves like a normal text field. Group separators and stray characters
 * are dropped; extra fraction digits are cut. Returns the normalised text
 * to keep in the input ("" and "." are valid mid-typing states for 0).
 */
export function parseMoneyInput(
  typed: string,
  fractionDigits = 2,
): { minor: number; text: string } {
  const cleaned = typed.replace(/[^0-9.]/g, '');
  const dot = cleaned.indexOf('.');
  const wholeRaw = dot === -1 ? cleaned : cleaned.slice(0, dot);
  const fractionRaw =
    dot === -1 ? '' : cleaned.slice(dot + 1).replace(/\./g, '').slice(0, fractionDigits);
  const whole = wholeRaw.replace(/^0+(?=\d)/, '').slice(0, 12);
  const text =
    dot === -1 ? whole : `${whole}.${fractionRaw}`;
  const scale = 10 ** fractionDigits;
  const minor =
    (whole === '' ? 0 : Number(whole)) * scale +
    (fractionRaw === '' ? 0 : Number(fractionRaw.padEnd(fractionDigits, '0')));
  return { minor, text };
}

/** Minor units back to the editable major-unit text (0 stays empty). */
export function minorToInputText(minor: number, fractionDigits = 2): string {
  if (!minor || minor <= 0) return '';
  const scale = 10 ** fractionDigits;
  const whole = Math.floor(minor / scale);
  const fraction = minor % scale;
  if (fractionDigits === 0) return String(whole);
  return `${whole}.${String(fraction).padStart(fractionDigits, '0')}`;
}

type Widths = Record<Kind | 'sign', number>;

/**
 * A tappable money input. The whole bordered field is the touch target and
 * opens the numeric keyboard; digits roll into place as you type and the
 * amount is formatted live (ETB 1,000.00). The value is kept in minor
 * units, so there is no floating-point rounding, while typing is in major
 * units: 500 typed = 500.00 shown = 50000 minor sent to the API.
 */
export function MoneyField({
  value,
  onChangeValue,
  label,
  currency = '$',
  fractionDigits = 2,
  groupSeparator = ',',
  decimalSeparator = '.',
  max = 99_999_999,
  haptics = true,
  editable = true,
  autoFocus = false,
  quickAmounts,
  error,
  textStyle,
  testID,
  style,
}: MoneyFieldProps) {
  const { colors, font, radius, space } = useKinetikTheme();
  const reduced = useReduceMotion();
  const haptic = useHaptic(haptics);
  const inputRef = useRef<TextInput>(null);
  const [focused, setFocused] = useState(false);
  const [rejected, setRejected] = useState(false);
  const [frameWidth, setFrameWidth] = useState(0);
  const [raw, setRaw] = useState(() => minorToInputText(value, fractionDigits));

  // External changes (quick chips elsewhere, presets, reset to 0) re-sync
  // the editable text; mid-typing states that already parse to `value`
  // (e.g. "500." or "500.0") are left alone.
  if (parseMoneyInput(raw, fractionDigits).minor !== value) {
    setRaw(minorToInputText(value, fractionDigits));
  }

  const glyphs = formatMinor(value, fractionDigits, groupSeparator, decimalSeparator);
  const text = currency + glyphs.map((g) => g.ch).join('');
  const requested = StyleSheet.flatten(textStyle)?.fontSize ?? font.size['4xl'];
  // Auto-shrink so "ETB 999,999.99" still fits a 390pt card: reserve the
  // frame padding and the edit/clear icon, estimate tabular digit width.
  const avail = frameWidth > 0 ? frameWidth : 320;
  const units = glyphs.length * 0.6 + currency.trim().length * 0.66 + 0.4;
  const size = Math.max(20, Math.min(requested, Math.floor((avail - 56) / units)));
  const amount: TextStyle = {
    color: value > 0 ? colors.text : colors.textSubtle,
    fontSize: size,
    fontWeight: font.weight.semibold,
    letterSpacing: font.tracking.tight,
  };
  const lineHeight = Math.round(size * 1.2);
  const styleKey = JSON.stringify(amount);

  const [widths, setWidths] = useState<{ key: string; w: Partial<Widths> }>({
    key: styleKey,
    w: {},
  });
  if (widths.key !== styleKey) setWidths({ key: styleKey, w: {} });
  const measured =
    widths.w.digit !== undefined &&
    widths.w.group !== undefined &&
    widths.w.decimal !== undefined &&
    widths.w.sign !== undefined;

  // Places are keyed from the right, so typing rolls every place instead of
  // inserting one. Places that drop off the left leave with a short exit.
  const [state, setState] = useState({
    value,
    glyphs,
    leaving: [] as Glyph[],
    dir: 1,
    batch: 0,
  });
  if (state.value !== value) {
    const lost = state.glyphs.length - glyphs.length;
    setState({
      value,
      glyphs,
      leaving: lost > 0 && !reduced ? state.glyphs.slice(0, lost) : [],
      dir: value >= state.value ? 1 : -1,
      batch: state.batch + 1,
    });
  }
  const { batch } = state;
  const leavingCount = state.leaving.length;
  useEffect(() => {
    if (leavingCount === 0) return;
    const id = setTimeout(
      () => setState((s) => (s.batch === batch ? { ...s, leaving: [] } : s)),
      durations.base,
    );
    return () => clearTimeout(id);
  }, [batch, leavingCount]);

  useEffect(() => {
    if (!rejected) return;
    const id = setTimeout(() => setRejected(false), 900);
    return () => clearTimeout(id);
  }, [rejected]);

  const change = (typed: string) => {
    const next = parseMoneyInput(typed, fractionDigits);
    if (!Number.isFinite(next.minor) || next.minor > max) {
      // Over the ceiling: keep the old amount, buzz, flash the border.
      haptic('warning');
      setRejected(true);
      return;
    }
    setRaw(next.text);
    if (next.minor !== value) {
      haptic('tick');
      onChangeValue(next.minor);
    }
  };

  const pick = (minor: number) => {
    haptic('tick');
    setRaw(minorToInputText(minor, fractionDigits));
    onChangeValue(minor);
  };

  const caret = useSharedValue(0);
  useEffect(() => {
    if (!focused) {
      cancelAnimation(caret);
      caret.set(0);
      return;
    }
    caret.set(1);
    if (reduced) return;
    caret.set(
      withRepeat(
        withSequence(
          withTiming(1, { duration: 500 }),
          withTiming(0, { duration: 180, easing: easings.inOut }),
          withTiming(0, { duration: 320 }),
          withTiming(1, { duration: 180, easing: easings.inOut }),
        ),
        -1,
      ),
    );
    return () => cancelAnimation(caret);
  }, [focused, reduced, caret]);
  const caretStyle = useAnimatedStyle(() => ({ opacity: caret.get() }));

  const measure =
    (kind: keyof Widths) =>
    (w: number): void =>
      setWidths((m) =>
        m.key !== styleKey || m.w[kind] !== undefined ? m : { ...m, w: { ...m.w, [kind]: w } },
      );

  const widthOf = (g: Glyph) => (measured ? widths.w[g.kind] : undefined);
  const colorOf = (g: Glyph) =>
    value === 0 ? colors.textSubtle : g.fraction ? colors.textMuted : amount.color;

  const chips = editable
    ? [...new Set((quickAmounts ?? []).filter((q) => q > 0 && q <= max))]
    : [];
  const chipLabel = (minor: number) => {
    const body = formatMinor(minor, fractionDigits, groupSeparator, decimalSeparator)
      .map((g) => g.ch)
      .join('')
      .replace(new RegExp(`\\${decimalSeparator}0+$`), '');
    return `${currency.trim()} ${body}`.trim();
  };

  const borderColor =
    error || rejected || value > max
      ? colors.danger
      : focused
        ? colors.azure
        : colors.borderStrong;

  return (
    <View testID={testID} style={[{ gap: space[2], alignSelf: 'stretch' }, style]}>
      {!measured ? (
        <View
          style={styles.measure}
          pointerEvents="none"
          importantForAccessibility="no-hide-descendants"
        >
          {(
            [
              ['digit', '0'],
              ['group', groupSeparator],
              ['decimal', decimalSeparator],
              ['sign', currency],
            ] as const
          ).map(([kind, ch]) => (
            <Text
              key={kind}
              style={[amount, styles.tabular]}
              onLayout={(e) => measure(kind)(e.nativeEvent.layout.width)}
            >
              {ch}
            </Text>
          ))}
        </View>
      ) : null}
      <View
        onLayout={(e) => setFrameWidth(e.nativeEvent.layout.width)}
        style={[
          styles.frame,
          {
            minHeight: Math.max(76, lineHeight + space[6]),
            borderRadius: radius.lg,
            borderColor,
            borderWidth: focused ? 2 : 1,
            backgroundColor: editable ? colors.surface : colors.surfaceSunken,
          },
        ]}
      >
        <View
          style={[styles.amount, { height: lineHeight + space[2] }]}
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <Text style={[amount, styles.tabular, { color: colors.textMuted, lineHeight }]}>
            {currency}
          </Text>
          {state.leaving.map((g, i) => (
            <Cell
              key={`out-${state.batch}-${i}`}
              glyph={g}
              width={widthOf(g)}
              height={lineHeight}
              style={amount}
              color={colorOf(g)}
              dir={state.dir}
              phase="leave"
              reduced={reduced}
            />
          ))}
          {glyphs.map((g, i) => (
            <Cell
              key={`p${glyphs.length - 1 - i}`}
              glyph={g}
              width={widthOf(g)}
              height={lineHeight}
              style={amount}
              color={colorOf(g)}
              dir={state.dir}
              phase="stay"
              reduced={reduced}
            />
          ))}
          {editable ? (
            <Animated.View
              style={[
                styles.caret,
                { height: Math.round(size * 0.9), backgroundColor: colors.azure },
                caretStyle,
              ]}
            />
          ) : null}
        </View>
        {editable ? (
          <>
            {/* The real input covers the whole field: any tap on the amount
                focuses it and opens the numeric keyboard. Its own text is
                transparent because the rolling glyphs above render it. */}
            <TextInput
              ref={inputRef}
              value={raw}
              onChangeText={change}
              keyboardType="decimal-pad"
              returnKeyType="done"
              autoFocus={autoFocus}
              caretHidden
              contextMenuHidden
              selectTextOnFocus={false}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              accessibilityLabel={label}
              accessibilityValue={{ text }}
              style={styles.input}
            />
            {value > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${label}: clear`}
                hitSlop={10}
                onPress={() => {
                  pick(0);
                  inputRef.current?.focus();
                }}
                style={styles.affordance}
              >
                <HugeiconsIcon icon={Cancel01Icon} size={20} color={colors.textMuted} strokeWidth={1.8} />
              </Pressable>
            ) : (
              <View pointerEvents="none" style={styles.affordance}>
                <HugeiconsIcon icon={Edit02Icon} size={20} color={colors.textSubtle} strokeWidth={1.8} />
              </View>
            )}
          </>
        ) : null}
      </View>
      {chips.length > 0 ? (
        <View style={styles.chips}>
          {chips.map((minor) => {
            const selected = value === minor;
            return (
              <Pressable
                key={minor}
                accessibilityRole="button"
                accessibilityLabel={`${label}: ${chipLabel(minor)}`}
                accessibilityState={{ selected }}
                onPress={() => pick(minor)}
                style={({ pressed }) => [
                  styles.chip,
                  {
                    borderColor: selected ? colors.azure : colors.border,
                    backgroundColor: selected ? colors.azure : colors.surfaceSunken,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
              >
                <Text
                  style={{
                    color: selected ? colors.onAzure : colors.text,
                    fontSize: font.size.sm,
                    fontWeight: font.weight.semibold,
                  }}
                >
                  {chipLabel(minor)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
      {error ? (
        <Text accessibilityLiveRegion="polite" style={{ color: colors.danger, fontSize: font.size.sm, fontWeight: font.weight.semibold }}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

type CellProps = {
  glyph: Glyph;
  width: number | undefined;
  height: number;
  style: TextStyle;
  color: TextStyle['color'];
  dir: number;
  phase: 'stay' | 'leave';
  reduced: boolean;
};

/** One place of the amount. A new digit rolls in over the old one; new places open from nothing. */
function Cell({ glyph, width, height, style, color, dir, phase, reduced }: CellProps) {
  const [roll, setRoll] = useState({ ch: glyph.ch, prev: null as string | null, n: 0 });
  if (roll.ch !== glyph.ch) setRoll({ ch: glyph.ch, prev: roll.ch, n: roll.n + 1 });

  const p = useSharedValue(1);
  const open = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (roll.n === 0 || reduced) return;
    p.set(0);
    p.set(withSpring(1, spring('snappy')));
  }, [roll.n, reduced, p]);
  useEffect(() => {
    if (phase === 'leave') {
      open.set(withTiming(0, { duration: durations.base, easing: easings.exit }));
    } else {
      open.set(withSpring(1, spring('smooth', reduced)));
    }
  }, [phase, reduced, open]);

  const box = useAnimatedStyle(() =>
    width === undefined ? {} : { width: width * open.get(), opacity: open.get() },
  );
  const incoming = useAnimatedStyle(() => ({
    transform: [
      { translateY: (1 - p.get()) * height * 0.6 * dir + (1 - open.get()) * height * 0.4 },
    ],
    opacity: Math.min(p.get(), open.get() * 1.5),
  }));
  const outgoing = useAnimatedStyle(() => ({
    transform: [{ translateY: -p.get() * height * 0.6 * dir }],
    opacity: 1 - p.get(),
  }));

  return (
    <Animated.View style={[styles.cell, { height }, box]}>
      {roll.prev !== null && roll.prev !== roll.ch ? (
        <Animated.Text
          style={[style, styles.tabular, styles.ghost, { color, lineHeight: height }, outgoing]}
        >
          {roll.prev}
        </Animated.Text>
      ) : null}
      <Animated.Text style={[style, styles.tabular, { color, lineHeight: height }, incoming]}>
        {glyph.ch}
      </Animated.Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  measure: { position: 'absolute', opacity: 0, flexDirection: 'row', top: 0, left: 0 },
  frame: {
    alignSelf: 'stretch',
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  amount: { flexDirection: 'row', alignItems: 'center', alignSelf: 'center' },
  tabular: { fontVariant: ['tabular-nums'], includeFontPadding: false },
  cell: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  ghost: { position: 'absolute' },
  caret: { width: 2, borderRadius: 1, marginLeft: 3 },
  input: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    color: 'transparent',
    fontSize: 20,
    textAlign: 'center',
  },
  affordance: {
    position: 'absolute',
    right: 12,
    top: 0,
    bottom: 0,
    width: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
