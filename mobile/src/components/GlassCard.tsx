import { View, StyleSheet, ViewStyle, StyleProp } from "react-native";
import { colors, radius, shadow, spacing } from "../theme/tokens";

interface GlassCardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  direction?: "row" | "column";
}

export function GlassCard({ children, style, direction = "column" }: GlassCardProps) {
  return (
    <View style={[styles.card, { flexDirection: direction }, shadow.card, style]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surfaceTranslucent,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md + spacing.xs,
    borderColor: colors.borderTranslucent,
    borderWidth: 1,
  },
});
