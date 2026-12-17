import { useLocalSearchParams, useRouter } from "expo-router";
import { LoanDetails } from "../../../../src/features/loans/LoanDetails";

export default function LoanDetailsRoute() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <LoanDetails
      loanId={id!}
      onBack={() => router.back()}
      onViewTransactions={() => router.push(`/(tabs)/loans/${id}/transactions`)}
      onRepay={(loanId) => router.push(`/(tabs)/loans/${loanId}/repay`)}
    />
  );
}
