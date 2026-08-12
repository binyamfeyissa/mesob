import { View, Text, TouchableOpacity, StyleSheet, Dimensions } from "react-native";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { Cancel02Icon, Delete01Icon, Delete02Icon } from "@hugeicons/core-free-icons";
import { colors, spacing, typography } from "../theme/tokens";

interface CustomNumpadProps {
  onPressNumber: (num: string) => void;
  onPressBackspace: () => void;
  showDecimal?: boolean;
}

const keyLetters: Record<string, string> = {
  "2": "ABC",
  "3": "DEF",
  "4": "GHI",
  "5": "JKL",
  "6": "MNO",
  "7": "PQRS",
  "8": "TUV",
  "9": "WXYZ",
};

export function CustomNumpad({ onPressNumber, onPressBackspace, showDecimal = false }: CustomNumpadProps) {
  const renderKey = (val: string, isAction = false) => {
    const letters = keyLetters[val];

    if (val === "empty") {
      return <View key={Math.random().toString()} style={[styles.key, styles.emptyKey]} />;
    }

    return (
      <TouchableOpacity
        key={val}
        style={styles.key}
        onPress={() => (isAction ? onPressBackspace() : onPressNumber(val))}
        accessibilityRole="button"
      >
        {isAction ? (
          <HugeiconsIcon icon={Delete01Icon} size={28} color="#111827" strokeWidth={2} />
        ) : (
          <View style={styles.keyContent}>
            <Text style={styles.keyText}>{val}</Text>
            {letters ? <Text style={styles.keyLetters}>{letters}</Text> : null}
          </View>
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
        {showDecimal ? renderKey(".") : renderKey("empty")}
        {renderKey("0")}
        {renderKey("backspace", true)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    backgroundColor: "#F3F4F6", // Grey background matching design
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 24,
    paddingBottom: 40,
    paddingHorizontal: 24,
    gap: 12,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: "100%",
    gap: 12,
  },
  key: {
    flex: 1,
    height: 60,
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  emptyKey: {
    backgroundColor: "transparent",
    shadowColor: "transparent",
    shadowOpacity: 0,
    elevation: 0,
  },
  keyContent: {
    alignItems: "center",
    justifyContent: "center",
  },
  keyText: {
    fontSize: 24,
    fontWeight: "500",
    color: "#111827",
  },
  keyLetters: {
    fontSize: 10,
    fontWeight: "600",
    color: "#6B7280",
    marginTop: -2,
    letterSpacing: 1,
  },
});
