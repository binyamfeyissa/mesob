import { useState } from "react";
import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";
import { LoansDashboard } from "../../../../src/features/loans/LoansDashboard";
import { LoanApplicationWizard } from "../../../../src/features/loans/LoanApplicationWizard";
import { RepayForm } from "../../../../src/features/loans/RepayForm";
import { colors, spacing, typography } from "../../../../src/theme/tokens";
import { TAB_BAR_TOTAL_HEIGHT } from "../navigation/AppNavigator";

type View_ = "dashboard" | "wizard" | "repay";

export function LoansScreen() {
  const [view, setView] = useState<View_>("dashboard");
  const [repayTarget, setRepayTarget] = useState<{ loanId: string; outstandingMinor: number } | null>(null);

  const handleRepay = (loanId: string, outstandingMinor: number) => {
    setRepayTarget({ loanId, outstandingMinor });
    setView("repay");
  };

  if (view === "wizard") {
    return (
      <View style={styles.flex}>
        <LoanApplicationWizard onCancel={() => setView("dashboard")} onComplete={() => setView("dashboard")} />
      </View>
    );
  }

  if (view === "repay" && repayTarget) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.subHeader}>
          <TouchableOpacity style={styles.backBtn} onPress={() => setView("dashboard")} accessibilityRole="button">
            <HugeiconsIcon icon={ArrowLeft01Icon} size={20} color={colors.textPrimary} strokeWidth={2} />
          </TouchableOpacity>
          <Text style={styles.subTitle}>Repay Loan</Text>
          <View style={styles.backBtn} />
        </View>
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: TAB_BAR_TOTAL_HEIGHT + 16 }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <RepayForm
            loanId={repayTarget.loanId}
            outstandingMinor={repayTarget.outstandingMinor}
          />
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.pageHeader}>
        <Text style={styles.pageTitle}>Loans & Credit</Text>
      </View>
      <LoansDashboard 
        onApply={() => setView("wizard")} 
        onRepay={handleRepay} 
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.surface },
  safe: { flex: 1, backgroundColor: colors.surface },
  pageHeader: { paddingHorizontal: spacing.md, paddingTop: spacing.md, marginBottom: spacing.sm },
  pageTitle: { ...typography.title },
  content: { paddingHorizontal: spacing.md },
  subHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  backBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: colors.surface, alignItems: "center", justifyContent: "center",
    shadowColor: "#000", shadowOpacity: 0.06, shadowRadius: 4, elevation: 2,
  },
  subTitle: { fontSize: 17, fontWeight: "700", color: colors.textPrimary },
});
