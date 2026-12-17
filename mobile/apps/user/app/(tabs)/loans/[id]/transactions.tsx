import { useLocalSearchParams, useRouter } from "expo-router";
import { TransactionHistory } from "../../../../src/features/loans/TransactionHistory";

export default function TransactionHistoryRoute() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  return <TransactionHistory loanId={id!} onBack={() => router.back()} />;
}
