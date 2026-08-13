import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { LoanHistory } from "../../../src/features/loans/LoanHistory";
import { colors } from "../../../../../src/theme/tokens";

export default function LoanHistoryRoute() {
  const router = useRouter();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }}>
      <LoanHistory 
        onBack={() => router.back()} 
        onSelectLoan={(id) => router.push(`/(tabs)/loans/${id}`)}
      />
    </SafeAreaView>
  );
}
