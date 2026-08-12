import { View, Text, StyleSheet } from "react-native";
import { colors } from "../../../../src/theme/tokens";

export function AnalyticsScreen() {
  return (
    <View style={styles.root}>
      <Text style={styles.text}>Analytics Coming Soon</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, alignItems: "center", justifyContent: "center" },
  text: { fontSize: 18, color: colors.textSecondary },
});
