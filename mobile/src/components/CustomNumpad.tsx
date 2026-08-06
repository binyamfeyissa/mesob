import { View, Text, TouchableOpacity, StyleSheet, Dimensions } from "react-native";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { Delete02Icon } from "@hugeicons/core-free-icons";
import { colors, spacing, typography } from "../theme/tokens";

interface CustomNumpadProps {
  onPressNumber: (num: string) => void;
  onPressBackspace: () => void;
  showDecimal?: boolean;
}

export function CustomNumpad({ onPressNumber, onPressBackspace, showDecimal = true }: CustomNumpadProps) {
  const renderKey = (val: string, isAction = false) => {
    return (
      <TouchableOpacity
        key={val}
        style={styles.key}
        onPress={() => (isAction ? onPressBackspace() : onPressNumber(val))}
        accessibilityRole="button"
      >
        {isAction ? (
          <HugeiconsIcon icon={Delete02Icon} size={28} color={colors.textPrimary} strokeWidth={2} />
        ) : (
          <Text style={styles.keyText}>{val}</Text>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        {renderKey("1")}
        {renderKey("2")}
        {renderKey("3")}
      </View>
      <View style={styles.row}>
        {renderKey("4")}
        {renderKey("5")}
        {renderKey("6")}
      </View>
      <View style={styles.row}>
        {renderKey("7")}
        {renderKey("8")}
        {renderKey("9")}
      </View>
      <View style={styles.row}>
        {showDecimal ? renderKey(".") : <View style={styles.key} />}
        {renderKey("0")}
        {renderKey("backspace", true)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    paddingVertical: spacing.md,
    gap: spacing.sm,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: "100%",
    gap: spacing.sm,
  },
  key: {
    flex: 1,
    height: Dimensions.get("window").height * 0.08,
    maxHeight: 70,
    backgroundColor: "rgba(255, 255, 255, 0.4)",
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  keyText: {
    ...typography.title,
    fontSize: 28,
  },
});
