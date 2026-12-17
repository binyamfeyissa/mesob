import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@mesob/api/client";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { Wallet01Icon } from "@hugeicons/core-free-icons";
import { RepaymentFlow } from "../../../../src/features/loans/RepaymentFlow";
import type { Loan } from "../../../../src/features/loans/shared";
import { useKinetikTheme } from "../../../../../../src/lib/kinetik/tokens/theme";
import { EmptyState } from "../../../../../../src/components/kinetik/empty-state";
import { NoticeBar } from "../../../../../../src/components/kinetik/notice-bar";
import { Header, Screen } from "../../../../../../src/components/mesob";
import { LoanSkeleton } from "../../../../src/features/loans/shared";
import { useT } from "../../../../../../src/i18n";

export default function RepayLoanRoute() {
  const router = useRouter();
  const t = useT();
  const { colors } = useKinetikTheme();
  const { id } = useLocalSearchParams<{ id: string }>();

  // Fetch the loan to get the outstanding balance (same query as before).
  const loansQuery = useQuery({
    queryKey: ["loans"],
    queryFn: () => apiFetch<{ data: Loan[] }>("/loans"),
  });

  if (loansQuery.isLoading) {
    return (
      <Screen>
        <Header title={t("loans.repayTitle")} onBack={() => router.back()} />
        <LoanSkeleton label={t("loans.loading")} />
      </Screen>
    );
  }

  const loan = loansQuery.data?.data?.find((l) => l.loan_id === id);
  if (!loan) {
    return (
      <Screen>
        <Header title={t("loans.repayTitle")} onBack={() => router.back()} />
        {loansQuery.isError ? (
          <NoticeBar
            messages={[{
              text: t("loans.loansUnavailable"),
              action: { label: t("loans.retry"), onPress: () => loansQuery.refetch() },
            }]}
          />
        ) : (
          <EmptyState
            title={t("loans.loanNotFound")}
            icon={<HugeiconsIcon icon={Wallet01Icon} size={26} color={colors.azure} strokeWidth={1.7} />}
            action={{ label: t("loans.back"), onPress: () => router.back() }}
          />
        )}
      </Screen>
    );
  }

  return (
    <RepaymentFlow
      loanId={id!}
      outstandingMinor={loan.outstanding_minor}
      onCancel={() => router.back()}
      onComplete={() => router.replace("/(tabs)/loans/")}
    />
  );
}
