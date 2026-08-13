import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { ApplyLoanFlow } from "../../../src/features/loans/ApplyLoanFlow";
import { colors } from "../../../../../src/theme/tokens";

export default function ApplyLoanRoute() {
  const router = useRouter();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }}>
      <ApplyLoanFlow 
        onCancel={() => router.back()} 
        onComplete={() => router.replace("/(tabs)/loans/")} 
      />
    </SafeAreaView>
  );
}
