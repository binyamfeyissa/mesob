import { useRouter } from "expo-router";
import { Dashboard } from "../../../src/features/loans/Dashboard";

export default function LoansDashboardRoute() {
  const router = useRouter();
  return (
    <Dashboard
      onApply={() => router.push("/(tabs)/loans/apply")}
      onViewHistory={() => router.push("/(tabs)/loans/history")}
      onRepay={(id) => router.push(`/(tabs)/loans/${id}/repay`)}
      onViewLoanDetails={(id) => router.push(`/(tabs)/loans/${id}`)}
    />
  );
}
