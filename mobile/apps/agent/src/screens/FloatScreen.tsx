import { ScrollView, StyleSheet, View } from "react-native";
import { FloatStatus } from "../../../../src/features/cashops/FloatStatus";
import { AgentHeader } from "../../../../src/components/AgentHeader";

export function FloatScreen() {
  return (
    <View style={styles.root}>
      <AgentHeader title="My Float" subtitle="Float balance & utilization limit" />
      <ScrollView
        contentContainerStyle={{ paddingBottom: 110, paddingTop: 16 }}
        showsVerticalScrollIndicator={false}
      >
        <FloatStatus />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#F9FAFC" },
});
