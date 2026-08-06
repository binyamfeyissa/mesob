import { View, Text, TextInput, StyleSheet } from "react-native";
import { colors, spacing, radius, typography } from "../theme/tokens";

interface AmountInputProps {
  value: string;
  onChangeText: (text: string) => void;
  label?: string;
  currency?: string;
  accessibilityLabel?: string;
}

export function AmountInput({
  value,
  onChangeText,
  label = "Amount",
  currency = "ETB",
  accessibilityLabel,
}: AmountInputProps) {
  return (
    <View style={styles.wrapper}>
      {label && <Text style={styles.label}>{label}</Text>}
      <View style={styles.row}>
        <Text style={styles.currency}>{currency}</Text>
        <TextInput
          style={styles.input}
          value={value}
          onChangeText={onChangeText}
          keyboardType="decimal-pad"
          placeholder="0.00"
          placeholderTextColor={colors.textMutedInverse}
          accessibilityLabel={accessibilityLabel ?? label}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { 
    marginBottom: spacing.md,
    backgroundColor: colors.surfaceTranslucent,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  label: { 
    ...typography.captionBold, 
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
  },
  currency: {
    ...typography.heading,
    color: colors.textSecondary,
    marginRight: spacing.sm,
  },
  input: {
    flex: 1,
    ...typography.heading,
    color: colors.textPrimary,
  },
});
