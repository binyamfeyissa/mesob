import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { FloatStatus } from "../../../../src/features/cashops/FloatStatus";
import { AgentHeader } from "../../../../src/components/AgentHeader";
import { colors, spacing } from "../../../../src/theme/tokens";
import { TAB_BAR_TOTAL_HEIGHT } from "../navigation/AgentNavigator";

export function FloatScreen() {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.root}>
      <AgentHeader title="My Float" />
      <ScrollView
        contentContainerStyle={{ paddingBottom: TAB_BAR_TOTAL_HEIGHT + 16, paddingTop: 16 }}
        showsVerticalScrollIndicator={false}
      >
        <FloatStatus />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
});
