import { useRouter } from "expo-router";
import { LoanHistory } from "../../../src/features/loans/LoanHistory";

export default function LoanHistoryRoute() {
  const router = useRouter();
  return (
    <LoanHistory
      onBack={() => router.back()}
      onSelectLoan={(id) => router.push(`/(tabs)/loans/${id}`)}
    />
  );
}
