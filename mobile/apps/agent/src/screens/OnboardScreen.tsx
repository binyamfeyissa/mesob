import { ScrollView, StyleSheet, View } from "react-native";
import { OnboardForm } from "../../../../src/features/cashops/OnboardForm";
import { AgentHeader } from "../../../../src/components/AgentHeader";

export function OnboardScreen() {
  return (
    <View style={styles.root}>
      <AgentHeader
        title="Onboard Customer"
        subtitle="Register a new customer account"
        showBack={true}
      />
      <ScrollView
        contentContainerStyle={{ paddingBottom: 110, paddingTop: 16 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <OnboardForm />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#F9FAFC" },
});
