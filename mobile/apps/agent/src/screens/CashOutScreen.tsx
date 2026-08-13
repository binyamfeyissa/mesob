import { ScrollView, StyleSheet, View } from "react-native";
import { CashOutForm } from "../../../../src/features/cashops/CashOutForm";
import { AgentHeader } from "../../../../src/components/AgentHeader";

export function CashOutScreen() {
  return (
    <View style={styles.root}>
      <AgentHeader title="Cash Out" subtitle="Process customer withdrawal request" showBack />
      <ScrollView
        contentContainerStyle={{ paddingBottom: 110, paddingTop: 16 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <CashOutForm />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#F9FAFC" },
});
