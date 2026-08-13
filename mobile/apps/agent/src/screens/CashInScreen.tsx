import { ScrollView, StyleSheet, View } from "react-native";
import { CashInForm } from "../../../../src/features/cashops/CashInForm";
import { AgentHeader } from "../../../../src/components/AgentHeader";

export function CashInScreen() {
  return (
    <View style={styles.root}>
      <AgentHeader title="Cash In" subtitle="Deposit cash to customer account" showBack />
      <ScrollView
        contentContainerStyle={{ paddingBottom: 110, paddingTop: 16 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <CashInForm />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#F9FAFC" },
});
