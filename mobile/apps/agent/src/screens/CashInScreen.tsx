import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CashInForm } from "../../../../src/features/cashops/CashInForm";
import { AgentHeader } from "../../../../src/components/AgentHeader";
import { colors } from "../../../../src/theme/tokens";
import { TAB_BAR_TOTAL_HEIGHT } from "../navigation/AgentNavigator";

export function CashInScreen() {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.root}>
      <AgentHeader title="Cash In" showBack />
      <ScrollView
        contentContainerStyle={{ paddingBottom: TAB_BAR_TOTAL_HEIGHT + 16, paddingTop: 16 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <CashInForm />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bgLight },
});
