import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { RepaymentFlow } from "../../../../src/features/loans/RepaymentFlow";
import { colors } from "../../../../../../src/theme/tokens";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@mesob/api/client";
import { ActivityIndicator } from "react-native";

export default function RepayLoanRoute() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  // Fetch the loan to get the outstanding balance
  const { data: loansData, isLoading } = useQuery({ 
    queryKey: ["loans"], 
    queryFn: () => apiFetch<{ data: any[] }>("/loans") 
  });

  if (isLoading) {
    return <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface, justifyContent: 'center' }}><ActivityIndicator size="large" color={colors.primary} /></SafeAreaView>;
  }

  const loan = loansData?.data?.find(l => l.loan_id === id);
  if (!loan) {
    return null; // Handle error appropriately
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }}>
      <RepaymentFlow 
        loanId={id!} 
        outstandingMinor={loan.outstanding_minor}
        onCancel={() => router.back()} 
        onComplete={() => router.replace("/(tabs)/loans/")} 
      />
    </SafeAreaView>
  );
}
