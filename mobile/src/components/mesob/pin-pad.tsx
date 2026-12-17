/**
 * Mesob PIN pad — custom numeric keypad on Kinetik tokens (no Kinetik
 * equivalent; Code Field alone would use the system keyboard).
 * Hugeicons only, light + dark via useKinetikTheme().
 */
import { Pressable, StyleSheet, Text, View } from "react-native";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { Delete02Icon, FingerPrintIcon } from "@hugeicons/core-free-icons";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";

export function PinDots({ length, filled, error }: { length: number; filled: number; error?: boolean }) {
  const { colors } = useKinetikTheme();
  return (
    <View style={styles.dots} accessibilityLabel={`${filled} of ${length}`}>
      {Array.from({ length }).map((_, i) => (
        <View
          key={i}
          style={[
            styles.dot,
            {
              backgroundColor: i < filled ? (error ? colors.danger : colors.ember) : colors.surfaceSunken,
              borderColor: error ? colors.danger : colors.border,
              transform: [{ scale: i < filled ? 1.15 : 1 }],
            },
          ]}
        />
      ))}
    </View>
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
  const keyStyle = [styles.key, { backgroundColor: colors.surface, borderColor: colors.border }];
  return (
    <View style={styles.pad}>
      {keys.map((k) => (
        <Pressable
          key={k}
          disabled={disabled}
          onPress={() => onDigit(k)}
          accessibilityRole="button"
          accessibilityLabel={k}
          style={({ pressed }) => [...keyStyle, pressed && { backgroundColor: colors.surfaceSunken }]}
        >
          <Text style={[styles.keyText, { color: colors.text }]}>{k}</Text>
        </Pressable>
      ))}
      {onBiometric ? (
        <Pressable
          disabled={disabled}
          onPress={onBiometric}
          accessibilityRole="button"
          accessibilityLabel={biometricLabel ?? "Biometric"}
          style={({ pressed }) => [...keyStyle, pressed && { backgroundColor: colors.surfaceSunken }]}
        >
          <HugeiconsIcon icon={FingerPrintIcon} size={26} color={colors.azure} strokeWidth={1.7} />
        </Pressable>
      ) : (
        <View style={styles.keySpacer} />
      )}
      <Pressable
        disabled={disabled}
        onPress={() => onDigit("0")}
        accessibilityRole="button"
        accessibilityLabel="0"
        style={({ pressed }) => [...keyStyle, pressed && { backgroundColor: colors.surfaceSunken }]}
      >
        <Text style={[styles.keyText, { color: colors.text }]}>0</Text>
      </Pressable>
      <Pressable
        disabled={disabled}
        onPress={onDelete}
        accessibilityRole="button"
        accessibilityLabel={deleteLabel}
        style={({ pressed }) => [...keyStyle, pressed && { backgroundColor: colors.surfaceSunken }]}
      >
        <HugeiconsIcon icon={Delete02Icon} size={24} color={colors.text} strokeWidth={1.7} />
      </Pressable>
    </View>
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
  dots: { flexDirection: "row", gap: 12, justifyContent: "center", marginVertical: 18 },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 1 },
  pad: {
    flexDirection: "row", flexWrap: "wrap", gap: 12,
    justifyContent: "center", maxWidth: 320, alignSelf: "center", width: "100%",
  },
  key: {
    width: "29%", aspectRatio: 1.35, borderRadius: 18, borderWidth: 1,
    alignItems: "center", justifyContent: "center",
  },
  keySpacer: { width: "29%", aspectRatio: 1.35 },
  keyText: { fontSize: 24, fontWeight: "700" },
});
