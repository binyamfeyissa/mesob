/**
 * Mesob PIN entry — dots + custom numeric pad on Kinetik tokens
 * (no Kinetik equivalent; Code Field alone would use the system keyboard).
 * Hugeicons only, light + dark via useKinetikTheme().
 * Dots pop as digits land and the row shakes on error; pass a changing
 * `shakeKey` to re-shake for a repeated error with the same message.
 */
import { useEffect, useRef } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming,
} from "react-native-reanimated";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { Delete02Icon, FingerPrintIcon } from "@hugeicons/core-free-icons";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { useReduceMotion } from "../../lib/kinetik/hooks/use-reduce-motion";

export function PinDots({
  length, filled, error, shakeKey,
}: {
  length: number;
  filled: number;
  error?: boolean;
  shakeKey?: number | string;
}) {
  const { colors } = useKinetikTheme();
  const reduced = useReduceMotion();
  const shake = useSharedValue(0);
  const lastShake = useRef<number | string | undefined>(undefined);

  useEffect(() => {
    if (!error) { lastShake.current = undefined; return; }
    if (shakeKey !== undefined && shakeKey === lastShake.current) return;
    lastShake.current = shakeKey;
    if (reduced) return;
    shake.set(withSequence(
      withTiming(-10, { duration: 45 }),
      withTiming(10, { duration: 65 }),
      withTiming(-6, { duration: 55 }),
      withTiming(5, { duration: 55 }),
      withSpring(0, { damping: 14, stiffness: 320 }),
    ));
  }, [error, shakeKey, reduced, shake]);

  const row = useAnimatedStyle(() => ({ transform: [{ translateX: shake.get() }] }));

  return (
    <Animated.View
      style={[styles.dots, row]}
      accessibilityLabel={`${filled} of ${length}`}
      accessibilityLiveRegion="polite"
    >
      {Array.from({ length }).map((_, i) => (
        <Dot
          key={i}
          state={i < filled ? "filled" : i === filled ? "next" : "empty"}
          error={!!error}
          colors={colors}
        />
      ))}
    </Animated.View>
  );
}

function Dot({
  state, error, colors,
}: {
  state: "filled" | "next" | "empty";
  error: boolean;
  colors: ReturnType<typeof useKinetikTheme>["colors"];
}) {
  const reduced = useReduceMotion();
  const scale = useSharedValue(1);
  const wasFilled = useRef(state === "filled");
  useEffect(() => {
    if (state === "filled" && !wasFilled.current && !reduced) {
      scale.set(withSequence(
        withSpring(1.45, { damping: 11, stiffness: 420 }),
        withSpring(1.12, { damping: 14, stiffness: 320 }),
      ));
    } else {
      scale.set(withSpring(state === "filled" ? 1.12 : 1, { damping: 16, stiffness: 300 }));
    }
    wasFilled.current = state === "filled";
  }, [state, reduced, scale]);
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <Animated.View
      style={[
        styles.dot,
        pop,
        state === "filled"
          ? { backgroundColor: error ? colors.danger : colors.azure, borderColor: error ? colors.danger : colors.azure }
          : state === "next"
            ? { backgroundColor: "transparent", borderColor: error ? colors.danger : colors.azure, borderWidth: 1.6 }
            : { backgroundColor: colors.surfaceSunken, borderColor: colors.border },
      ]}
    />
  );
}

export function PinPad({
  onDigit,
  onDelete,
  onBiometric,
  biometricLabel,
  deleteLabel,
  disabled,
}: {
  onDigit: (d: string) => void;
  onDelete: () => void;
  onBiometric?: () => void;
  biometricLabel?: string;
  deleteLabel: string;
  disabled?: boolean;
}) {
  const { colors } = useKinetikTheme();
  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];
  return (
    <View style={[styles.pad, disabled && styles.padDisabled]}>
      {keys.map((k) => (
        <PadKey key={k} label={k} disabled={disabled} onPress={() => onDigit(k)}>
          <Text style={[styles.keyText, { color: colors.text }]}>{k}</Text>
        </PadKey>
      ))}
      {onBiometric ? (
        <PadKey
          label={biometricLabel ?? "Biometric"}
          disabled={disabled}
          ghost
          onPress={onBiometric}
        >
          <HugeiconsIcon icon={FingerPrintIcon} size={28} color={colors.azure} strokeWidth={1.7} />
        </PadKey>
      ) : (
        <View style={styles.keySpacer} />
      )}
      <PadKey label="0" disabled={disabled} onPress={() => onDigit("0")}>
        <Text style={[styles.keyText, { color: colors.text }]}>0</Text>
      </PadKey>
      <PadKey label={deleteLabel} disabled={disabled} ghost onPress={onDelete}>
        <HugeiconsIcon icon={Delete02Icon} size={26} color={colors.textMuted} strokeWidth={1.7} />
      </PadKey>
    </View>
  );
}

function PadKey({
  label, disabled, ghost, onPress, children,
}: {
  label: string;
  disabled?: boolean;
  ghost?: boolean;
  onPress: () => void;
  children: React.ReactNode;
}) {
  const { colors } = useKinetikTheme();
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        styles.key,
        ghost
          ? { backgroundColor: pressed ? colors.surfaceSunken : "transparent", borderColor: "transparent" }
          : {
              backgroundColor: pressed ? colors.azureSoft : colors.surface,
              borderColor: pressed ? colors.azure : colors.border,
            },
        pressed && styles.keyPressed,
      ]}
    >
      {children}
    </Pressable>
  );
}

/** Reject repeated digits (111111) and simple sequences (123456 / 654321). */
export function isWeakPin(pin: string): boolean {
  if (!/^\d+$/.test(pin) || pin.length < 4) return true;
  if (/^(\d)\1+$/.test(pin)) return true;
  const asc = "0123456789";
  const desc = "9876543210";
  if (asc.includes(pin) || desc.includes(pin)) return true;
  return false;
}

const styles = StyleSheet.create({
  dots: {
    flexDirection: "row", gap: 14, justifyContent: "center",
    alignItems: "center", minHeight: 28,
  },
  dot: { width: 15, height: 15, borderRadius: 8, borderWidth: 1 },
  pad: {
    flexDirection: "row", flexWrap: "wrap", gap: 10,
    justifyContent: "space-between", width: "100%", maxWidth: 348, alignSelf: "center",
  },
  padDisabled: { opacity: 0.55 },
  key: {
    width: "31%", height: 62, borderRadius: 20, borderWidth: 1,
    alignItems: "center", justifyContent: "center",
  },
  keyPressed: { transform: [{ scale: 0.96 }] },
  keySpacer: { width: "31%", height: 62 },
  keyText: { fontSize: 25, fontWeight: "700", fontVariant: ["tabular-nums"] },
});
