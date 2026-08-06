import { TouchableOpacity, Text, StyleSheet, ActivityIndicator } from "react-native";
import { colors, radius, shadow, typography } from "../theme/tokens";

interface PrimaryButtonProps {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: "primary" | "secondary" | "success" | "danger";
}

export function PrimaryButton({
  label,
  onPress,
  loading = false,
  disabled = false,
  variant = "primary",
}: PrimaryButtonProps) {
  const bgMap = {
    primary: colors.primary,
    secondary: colors.secondary,
    success: colors.success,
    danger: colors.error,
  };

  const textMap = {
    primary: colors.textInverse,
    secondary: colors.textPrimary,
    success: colors.textInverse,
    danger: colors.textInverse,
  };

  return (
    <TouchableOpacity
      style={[
        styles.btn,
        { backgroundColor: bgMap[variant] },
        (disabled || loading) && styles.disabled,
      ]}
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || loading }}
    >
      {loading ? (
        <ActivityIndicator color={textMap[variant]} />
      ) : (
        <Text style={[styles.label, { color: textMap[variant] }]}>{label}</Text>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  btn: {
    borderRadius: radius.pill,
    paddingVertical: 16,
    minHeight: 56,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  disabled: { opacity: 0.45 },
  label: { ...typography.bodyBold, color: "#FFF" },
});
