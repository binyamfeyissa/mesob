import { ScrollView, StyleSheet, View } from "react-native";
import { SyncStatus } from "../../../../src/features/cashops/SyncStatus";
import { AgentHeader } from "../../../../src/components/AgentHeader";

export function SyncScreen() {
  return (
    <View style={styles.root}>
      <AgentHeader title="Offline Queue" subtitle="Pending cash operations & sync status" />
      <ScrollView
        contentContainerStyle={{ paddingBottom: 110, paddingTop: 16 }}
        showsVerticalScrollIndicator={false}
      >
        <SyncStatus />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#F9FAFC" },
});
