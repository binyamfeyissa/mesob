import { useRouter } from "expo-router";
import { ApplyLoanFlow } from "../../../src/features/loans/ApplyLoanFlow";

export default function ApplyLoanRoute() {
  const router = useRouter();
  return (
    <ApplyLoanFlow
      onCancel={() => router.back()}
      onComplete={() => router.replace("/(tabs)/loans/")}
    />
  );
}
