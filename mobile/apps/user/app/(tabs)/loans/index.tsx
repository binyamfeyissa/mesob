import { View, Text, StyleSheet, TouchableOpacity, Image } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";
import { Dashboard } from "../../../src/features/loans/Dashboard";
import { colors } from "../../../../../src/theme/tokens";

export default function LoansDashboardRoute() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.menuBtn} onPress={() => router.back()}>
          <HugeiconsIcon icon={ArrowLeft01Icon} size={24} color={colors.textPrimary} strokeWidth={2} />
        </TouchableOpacity>
        
        <Text style={styles.headerTitle}>Loans & Credit</Text>
        
        <Image 
          source={{ uri: "https://i.pravatar.cc/150?img=11" }} 
          style={styles.avatar}
        />
      </View>

      <Dashboard 
        onApply={() => router.push("/(tabs)/loans/apply")}
        onViewHistory={() => router.push("/(tabs)/loans/history")}
        onRepay={(id, out) => router.push(`/(tabs)/loans/${id}/repay`)}
        onViewLoanDetails={(id) => router.push(`/(tabs)/loans/${id}`)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F7F9FC" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#F7F9FC",
  },
  menuBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#FFF",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: colors.textPrimary,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#E5E7EB",
  },
});
