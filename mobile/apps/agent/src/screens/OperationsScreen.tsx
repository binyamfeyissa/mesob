import { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Image,
} from "react-native";
import { HugeiconsIcon } from "@hugeicons/react-native";
import {
  ArrowDown01Icon,
  ArrowUp01Icon,
  UserAdd01Icon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  CloudSyncIcon,
  Notification01Icon,
} from "@hugeicons/core-free-icons";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "../../../../src/api/client";
import { FloatHeroCard } from "../../../../src/features/cashops/FloatHeroCard";
import { CashInForm } from "../../../../src/features/cashops/CashInForm";
import { CashOutForm } from "../../../../src/features/cashops/CashOutForm";
import { OnboardForm } from "../../../../src/features/cashops/OnboardForm";
import { colors } from "../../../../src/theme/tokens";

import { useSafeAreaInsets } from "react-native-safe-area-context";

type OpMode = "hub" | "cashin" | "cashout" | "onboard";

interface FloatData {
  agent_id: string;
  float_minor: number;
  float_limit_minor: number;
  status: string;
}

export function OperationsScreen() {
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<OpMode>("hub");
  const topPadding = Math.max(insets.top, 12) + 6;

  const { data: floatData, isLoading: floatLoading } = useQuery<FloatData>({
    queryKey: ["agent-float"],
    queryFn: () => apiFetch("/agent/float"),
  });

  const floatMinor = floatData?.float_minor ?? 0;
  const limitMinor = floatData?.float_limit_minor ?? 0;
  const status = floatData?.status ?? "ACTIVE";

  if (mode !== "hub") {
    const title =
      mode === "cashin"
        ? "Cash In Deposit"
        : mode === "cashout"
        ? "Cash Out Withdrawal"
        : "Agent Onboarding";

    return (
      <View style={styles.root}>
        {/* Top Header Bar */}
        <View style={[styles.subHeader, { paddingTop: topPadding }]}>
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => setMode("hub")}
            accessibilityRole="button"
          >
            <HugeiconsIcon icon={ArrowLeft01Icon} size={22} color="#1E293B" strokeWidth={2} />
          </TouchableOpacity>
          <Text style={styles.subTitle}>{title}</Text>
          <TouchableOpacity style={styles.iconBtn}>
            <HugeiconsIcon icon={Notification01Icon} size={22} color="#1E293B" strokeWidth={1.5} />
          </TouchableOpacity>
        </View>

        <ScrollView
          contentContainerStyle={{ paddingBottom: 120 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {mode === "cashin" && <CashInForm />}
          {mode === "cashout" && <CashOutForm />}
          {mode === "onboard" && <OnboardForm />}
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      {/* Fixed Main Header */}
      <View style={[styles.mainHeader, { paddingTop: topPadding }]}>
        <View>
          <Text style={styles.headerEyebrow}>AGENT CASH DESK</Text>
          <Text style={styles.mainTitle}>Cash Operations</Text>
        </View>
        <TouchableOpacity style={styles.iconBtn}>
          <HugeiconsIcon icon={Notification01Icon} size={22} color="#1E293B" strokeWidth={1.5} />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Float Balance Hero Card */}
        <View style={styles.heroWrapper}>
          <FloatHeroCard
            floatMinor={floatMinor}
            limitMinor={limitMinor}
            agentStatus={status}
            isLoading={floatLoading}
          />
        </View>

        {/* Section Heading */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Perform Operation</Text>
          <Text style={styles.sectionSubtitle}>
            Select a cash desk operation to serve customer.
          </Text>
        </View>

        {/* Operation Cards */}
        <View style={styles.grid}>
          {/* Cash In Card */}
          <TouchableOpacity
            style={[styles.opCard, { backgroundColor: "#EBF1FC", borderColor: "#D8E4FA" }]}
            onPress={() => setMode("cashin")}
            activeOpacity={0.85}
          >
            <View style={styles.cardHeader}>
              <View style={[styles.cardIconWrapper, { backgroundColor: "#D8E4FA" }]}>
                <HugeiconsIcon icon={ArrowDown01Icon} size={28} color="#173B8F" strokeWidth={2} />
              </View>
              <View style={styles.cardHeaderTexts}>
                <Text style={[styles.cardTitle, { color: "#173B8F" }]}>Cash In Deposit</Text>
                <Text style={styles.cardDesc}>
                  Deposit physical cash from customer directly into their digital wallet.
                </Text>
              </View>
              <View style={[styles.arrowBtn, { backgroundColor: "#173B8F" }]}>
                <HugeiconsIcon icon={ArrowRight01Icon} size={18} color="#FFF" />
              </View>
            </View>

            <Image
              source={require("../../../../src/assets/images/mesob icon for light background.png")}
              style={styles.cardIllustration}
              resizeMode="contain"
            />
          </TouchableOpacity>

          {/* Cash Out Card */}
          <TouchableOpacity
            style={[styles.opCard, { backgroundColor: "#FFF7ED", borderColor: "#FFEDD5" }]}
            onPress={() => setMode("cashout")}
            activeOpacity={0.85}
          >
            <View style={styles.cardHeader}>
              <View style={[styles.cardIconWrapper, { backgroundColor: "#FFEDD5" }]}>
                <HugeiconsIcon icon={ArrowUp01Icon} size={28} color="#C2410C" strokeWidth={2} />
              </View>
              <View style={styles.cardHeaderTexts}>
                <Text style={[styles.cardTitle, { color: "#C2410C" }]}>Cash Out Withdrawal</Text>
                <Text style={styles.cardDesc}>
                  Disburse physical cash to customer from their digital wallet balance.
                </Text>
              </View>
              <View style={[styles.arrowBtn, { backgroundColor: "#C2410C" }]}>
                <HugeiconsIcon icon={ArrowRight01Icon} size={18} color="#FFF" />
              </View>
            </View>

            <Image
              source={require("../../../../src/assets/images/mesob icon for light background.png")}
              style={styles.cardIllustration}
              resizeMode="contain"
            />
          </TouchableOpacity>

          {/* Onboarding Card */}
          <TouchableOpacity
            style={[styles.opCard, { backgroundColor: "#ECFDF5", borderColor: "#D1FAE5" }]}
            onPress={() => setMode("onboard")}
            activeOpacity={0.85}
          >
            <View style={styles.cardHeader}>
              <View style={[styles.cardIconWrapper, { backgroundColor: "#D1FAE5" }]}>
                <HugeiconsIcon icon={UserAdd01Icon} size={28} color="#047857" strokeWidth={2} />
              </View>
              <View style={styles.cardHeaderTexts}>
                <Text style={[styles.cardTitle, { color: "#047857" }]}>Register Agent Customer</Text>
                <Text style={styles.cardDesc}>
                  Register new customer Fayda account for digital banking services.
                </Text>
              </View>
              <View style={[styles.arrowBtn, { backgroundColor: "#047857" }]}>
                <HugeiconsIcon icon={ArrowRight01Icon} size={18} color="#FFF" />
              </View>
            </View>

            <Image
              source={require("../../../../src/assets/images/mesob icon for light background.png")}
              style={styles.cardIllustration}
              resizeMode="contain"
            />
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#F8FAFC" },

  mainHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    backgroundColor: "#F8FAFC",
  },
  headerEyebrow: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1,
    color: "#94A3B8",
    marginBottom: 2,
  },
  mainTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: "#1E293B",
    letterSpacing: -0.5,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#E8EDF3",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },

  subHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    backgroundColor: "#F8FAFC",
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#E8EDF3",
  },
  subTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: "#1E293B",
  },

  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 120,
  },

  heroWrapper: {
    marginTop: 6,
    marginBottom: 20,
  },

  sectionHeader: {
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#1E293B",
  },
  sectionSubtitle: {
    fontSize: 11,
    color: "#64748B",
    marginTop: 2,
  },

  grid: {
    gap: 14,
  },

  opCard: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 18,
    position: "relative",
    overflow: "hidden",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.03,
    shadowRadius: 10,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    zIndex: 1,
  },
  cardIconWrapper: {
    width: 46,
    height: 46,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  cardHeaderTexts: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "800",
    marginBottom: 4,
  },
  cardDesc: {
    fontSize: 11,
    lineHeight: 16,
    color: "#475569",
    paddingRight: 8,
  },
  arrowBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  cardIllustration: {
    position: "absolute",
    right: -15,
    bottom: -15,
    width: 100,
    height: 100,
    opacity: 0.08,
    zIndex: 0,
  },
});
