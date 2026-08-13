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
  ArrowLeft01Icon,
  ArrowRight01Icon,
  UserGroupIcon,
  Shield01Icon,
  Notification01Icon,
  Add01Icon,
} from "@hugeicons/core-free-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { IqubGroupList } from "../../../../src/features/iqub/IqubGroupList";
import { IddirGroupList } from "../../../../src/features/iddir/IddirGroupList";
import { IqubGroupDetail, type IqubGroupData } from "../../../../src/features/iqub/IqubGroupDetail";
import { IddirGroupDetail, type IddirGroupData } from "../../../../src/features/iddir/IddirGroupDetail";
import { CreateIqubForm } from "../../../../src/features/iqub/CreateIqubForm";
import { CreateIddirForm } from "../../../../src/features/iddir/CreateIddirForm";
import { useAuthStore } from "../../../../src/lib/authStore";
import { colors } from "../../../../src/theme/tokens";

type CommMode =
  | { tag: "hub" }
  | { tag: "iqub-list" }
  | { tag: "iddir-list" }
  | { tag: "create-iqub" }
  | { tag: "create-iddir" }
  | { tag: "iqub-detail"; group: IqubGroupData }
  | { tag: "iddir-detail"; group: IddirGroupData };

export function AgentCommunityScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuthStore();
  const [mode, setMode] = useState<CommMode>({ tag: "hub" });
  const topPadding = Math.max(insets.top, 12) + 6;

  const goHub = () => setMode({ tag: "hub" });
  const goIqubList = () => setMode({ tag: "iqub-list" });
  const goIddirList = () => setMode({ tag: "iddir-list" });

  if (mode.tag !== "hub") {
    const isCreate = mode.tag === "create-iqub" || mode.tag === "create-iddir";
    const isDetail = mode.tag === "iqub-detail" || mode.tag === "iddir-detail";
    const isIqub = mode.tag === "iqub-list" || mode.tag === "create-iqub" || mode.tag === "iqub-detail";

    const title =
      mode.tag === "iqub-list"
        ? "Iqub (Rotating Savings)"
        : mode.tag === "iddir-list"
        ? "Iddir (Social Insurance)"
        : mode.tag === "create-iqub"
        ? "Create Iqub Group"
        : mode.tag === "create-iddir"
        ? "Create Iddir Group"
        : mode.tag === "iqub-detail"
        ? mode.group.name
        : mode.group.name;

    return (
      <View style={styles.root}>
        {/* Top Header Bar */}
        <View style={[styles.subHeader, { paddingTop: topPadding }]}>
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => {
              if (isDetail) {
                if (mode.tag === "iqub-detail") goIqubList();
                else goIddirList();
              } else if (isCreate) {
                if (mode.tag === "create-iqub") goIqubList();
                else goIddirList();
              } else {
                goHub();
              }
            }}
            accessibilityRole="button"
          >
            <HugeiconsIcon icon={ArrowLeft01Icon} size={22} color="#1E293B" strokeWidth={2} />
          </TouchableOpacity>
          <Text style={styles.subTitle} numberOfLines={1}>{title}</Text>
          <TouchableOpacity style={styles.iconBtn}>
            <HugeiconsIcon icon={Notification01Icon} size={22} color="#1E293B" strokeWidth={1.5} />
          </TouchableOpacity>
        </View>

        <View style={{ flex: 1 }}>
          {mode.tag === "iqub-list" && (
            <IqubGroupList
              onSelect={(group) => setMode({ tag: "iqub-detail", group })}
              onCreate={() => setMode({ tag: "create-iqub" })}
            />
          )}
          {mode.tag === "iddir-list" && (
            <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120 }}>
              <View style={styles.card}>
                <IddirGroupList
                  onSelect={(group) => setMode({ tag: "iddir-detail", group })}
                />
              </View>
            </ScrollView>
          )}
          {mode.tag === "create-iqub" && <CreateIqubForm onDone={goIqubList} />}
          {mode.tag === "create-iddir" && <CreateIddirForm onDone={goIddirList} />}
          {mode.tag === "iqub-detail" && (
            <IqubGroupDetail
              group={mode.group}
              currentUserId={user?.userId ?? ""}
              onBack={goIqubList}
            />
          )}
          {mode.tag === "iddir-detail" && (
            <IddirGroupDetail
              group={mode.group}
              onBack={goIddirList}
            />
          )}
        </View>

        {/* Floating Create FAB */}
        {!isCreate && !isDetail && (
          <TouchableOpacity
            style={styles.fab}
            onPress={() => setMode({ tag: isIqub ? "create-iqub" : "create-iddir" })}
            activeOpacity={0.85}
            accessibilityRole="button"
          >
            <HugeiconsIcon icon={Add01Icon} size={22} color="#FFF" strokeWidth={2.5} />
            <Text style={styles.fabText}>Create {isIqub ? "Iqub" : "Iddir"}</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }

  // Service Hub View
  return (
    <View style={styles.root}>
      {/* Fixed Main Header */}
      <View style={[styles.mainHeader, { paddingTop: topPadding }]}>
        <View>
          <Text style={styles.headerEyebrow}>COMMUNITY DESK</Text>
          <Text style={styles.mainTitle}>Community Groups</Text>
        </View>
        <TouchableOpacity style={styles.iconBtn}>
          <HugeiconsIcon icon={Notification01Icon} size={22} color="#1E293B" strokeWidth={1.5} />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Welcome Section */}
        <View style={styles.welcomeSection}>
          <Text style={styles.welcomeTitle}>Community Hub</Text>
          <Text style={styles.welcomeSubtitle}>
            Manage community savings pools and social support groups.
          </Text>
        </View>

        {/* Iqub Savings Card */}
        <TouchableOpacity
          style={[styles.serviceCard, { backgroundColor: "#EBF1FC", borderColor: "#D8E4FA" }]}
          onPress={goIqubList}
          activeOpacity={0.85}
        >
          <View style={styles.cardHeader}>
            <View style={[styles.cardIconWrapper, { backgroundColor: "#D8E4FA" }]}>
              <HugeiconsIcon icon={UserGroupIcon} size={30} color="#173B8F" strokeWidth={1.8} />
            </View>
            <View style={styles.cardHeaderTexts}>
              <Text style={[styles.cardTitle, { color: "#173B8F" }]}>Iqub (Savings)</Text>
              <Text style={styles.cardDesc}>
                Manage rotating savings pools, contributions, and payout schedules.
              </Text>
            </View>
            <View style={[styles.arrowBtn, { backgroundColor: "#173B8F" }]}>
              <HugeiconsIcon icon={ArrowRight01Icon} size={18} color="#FFF" />
            </View>
          </View>

          <View style={styles.bulletList}>
            <View style={styles.bulletRow}>
              <View style={[styles.bulletIconWrapper, { backgroundColor: "#D8E4FA" }]}>
                <HugeiconsIcon icon={UserGroupIcon} size={12} color="#173B8F" />
              </View>
              <Text style={styles.bulletItem}>Rotating savings pools</Text>
            </View>
            <View style={styles.bulletRow}>
              <View style={[styles.bulletIconWrapper, { backgroundColor: "#D8E4FA" }]}>
                <HugeiconsIcon icon={Shield01Icon} size={12} color="#173B8F" />
              </View>
              <Text style={styles.bulletItem}>Secure contributions & payouts</Text>
            </View>
          </View>

          <Image
            source={require("../../../../src/assets/images/iqub_card.png")}
            style={styles.cardIllustration}
            resizeMode="contain"
          />
        </TouchableOpacity>

        {/* Iddir Protection Card */}
        <TouchableOpacity
          style={[styles.serviceCard, { backgroundColor: "#FDF5E6", borderColor: "#FBEAC8" }]}
          onPress={goIddirList}
          activeOpacity={0.85}
        >
          <View style={styles.cardHeader}>
            <View style={[styles.cardIconWrapper, { backgroundColor: "#FBEAC8" }]}>
              <HugeiconsIcon icon={Shield01Icon} size={30} color="#D97706" strokeWidth={1.8} />
            </View>
            <View style={styles.cardHeaderTexts}>
              <Text style={[styles.cardTitle, { color: "#D97706" }]}>Iddir (Insurance)</Text>
              <Text style={styles.cardDesc}>
                Manage mutual assistance groups, emergency funds, and claim payouts.
              </Text>
            </View>
            <View style={[styles.arrowBtn, { backgroundColor: "#D97706" }]}>
              <HugeiconsIcon icon={ArrowRight01Icon} size={18} color="#FFF" />
            </View>
          </View>

          <View style={styles.bulletList}>
            <View style={styles.bulletRow}>
              <View style={[styles.bulletIconWrapper, { backgroundColor: "#FBEAC8" }]}>
                <HugeiconsIcon icon={UserGroupIcon} size={12} color="#D97706" />
              </View>
              <Text style={styles.bulletItem}>Mutual aid support groups</Text>
            </View>
            <View style={styles.bulletRow}>
              <View style={[styles.bulletIconWrapper, { backgroundColor: "#FBEAC8" }]}>
                <HugeiconsIcon icon={Shield01Icon} size={12} color="#D97706" />
              </View>
              <Text style={styles.bulletItem}>Emergency claims handling</Text>
            </View>
          </View>

          <Image
            source={require("../../../../src/assets/images/idir_card.png")}
            style={styles.cardIllustration}
            resizeMode="contain"
          />
        </TouchableOpacity>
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

  subHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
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
    flex: 1,
    textAlign: "center",
    marginHorizontal: 8,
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

  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 120,
    gap: 16,
  },

  welcomeSection: {
    marginTop: 6,
    marginBottom: 4,
  },
  welcomeTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#1E293B",
    letterSpacing: -0.4,
  },
  welcomeSubtitle: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 2,
  },

  serviceCard: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 20,
    position: "relative",
    overflow: "hidden",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    zIndex: 1,
  },
  cardIconWrapper: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  cardHeaderTexts: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 4,
  },
  cardDesc: {
    fontSize: 11,
    lineHeight: 16,
    color: "#475569",
    paddingRight: 10,
  },
  arrowBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },

  bulletList: {
    marginTop: 16,
    gap: 8,
    zIndex: 1,
  },
  bulletRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  bulletIconWrapper: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  bulletItem: {
    fontSize: 12,
    fontWeight: "600",
    color: "#334155",
  },

  cardIllustration: {
    position: "absolute",
    right: -15,
    bottom: -15,
    width: 140,
    height: 100,
    opacity: 0.25,
    zIndex: 0,
  },

  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#E8EDF3",
    overflow: "hidden",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.04,
    shadowRadius: 16,
    elevation: 2,
  },

  fab: {
    position: "absolute",
    right: 20,
    bottom: 24,
    backgroundColor: colors.primary,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 18,
    height: 48,
    borderRadius: 24,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },
  fabText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800",
  },
});
