import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { TransactionHistory } from "../../../../src/features/loans/TransactionHistory";
import { colors } from "../../../../../../src/theme/tokens";

export default function TransactionHistoryRoute() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }}>
      <TransactionHistory 
        loanId={id!} 
        onBack={() => router.back()} 
      />
    </SafeAreaView>
  );
}
