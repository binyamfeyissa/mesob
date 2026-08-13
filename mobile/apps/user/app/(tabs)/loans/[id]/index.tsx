import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { LoanDetails } from "../../../../src/features/loans/LoanDetails";
import { colors } from "../../../../../../src/theme/tokens";

export default function LoanDetailsRoute() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }}>
      <LoanDetails 
        loanId={id!} 
        onBack={() => router.back()} 
        onViewTransactions={() => router.push(`/(tabs)/loans/${id}/transactions`)}
        onRepay={(loanId) => router.push(`/(tabs)/loans/${loanId}/repay`)}
      />
    </SafeAreaView>
  );
}
