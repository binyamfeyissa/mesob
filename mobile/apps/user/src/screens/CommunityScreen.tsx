import { useState } from "react";
import { View, Text, TouchableOpacity, ScrollView, StyleSheet, Image } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { ArrowLeft01Icon, Menu01Icon, Notification01Icon, ArrowRight01Icon, UserGroupIcon, Shield01Icon } from "@hugeicons/core-free-icons";
import { IqubGroupList } from "../../../../src/features/iqub/IqubGroupList";
import { IddirGroupList } from "../../../../src/features/iddir/IddirGroupList";
import { IqubGroupDetail } from "../../../../src/features/iqub/IqubGroupDetail";
import { IddirGroupDetail } from "../../../../src/features/iddir/IddirGroupDetail";
import { CreateIqubForm } from "../../../../src/features/iqub/CreateIqubForm";
import { CreateIddirForm } from "../../../../src/features/iddir/CreateIddirForm";
import { JoinGroupForm } from "../../../../src/features/iqub/JoinGroupForm";
import { useAuthStore } from "../../../../src/lib/authStore";
import { colors, spacing, shadow } from "../../../../src/theme/tokens";
import type { IqubGroupData } from "../../../../src/features/iqub/IqubGroupDetail";
import type { IddirGroupData } from "../../../../src/features/iddir/IddirGroupDetail";

type CommView =
  | { tag: "choose-service" }
  | { tag: "iqub-list" }
  | { tag: "iddir-list" }
  | { tag: "create-iqub" }
  | { tag: "create-iddir" }
  | { tag: "join-iqub" }
  | { tag: "iqub-detail"; group: IqubGroupData }
  | { tag: "iddir-detail"; group: IddirGroupData };

function viewTitle(view: CommView): string {
  switch (view.tag) {
    case "iqub-list": return "Iqub (Savings)";
    case "iddir-list": return "Iddir (Insurance)";
    case "create-iqub": return "Create Iqub Group";
    case "create-iddir": return "Create Iddir Group";
    case "join-iqub": return "Join Iqub Group";
    case "iqub-detail": return view.group.name;
    case "iddir-detail": return view.group.name;
    default: return "Choose a Service";
  }
}

export function CommunityScreen() {
  const { user } = useAuthStore();
  const [view, setView] = useState<CommView>({ tag: "choose-service" });

  const goHome = () => setView({ tag: "choose-service" });
  const goIqubList = () => setView({ tag: "iqub-list" });
  const goIddirList = () => setView({ tag: "iddir-list" });

  // Common Header for sub-screens
  const SubHeader = ({ title, onBack, leftIcon: LeftIcon }: { title: string, onBack: () => void, leftIcon?: any }) => (
    <View style={styles.subHeader}>
      <TouchableOpacity style={styles.iconBtn} onPress={onBack}>
        <HugeiconsIcon icon={LeftIcon || ArrowLeft01Icon} size={24} color={colors.text} strokeWidth={2} />
      </TouchableOpacity>
      <Text style={styles.subTitle} numberOfLines={1}>{title}</Text>
      <TouchableOpacity style={styles.iconBtn}>
        <HugeiconsIcon icon={Notification01Icon} size={24} color={colors.text} strokeWidth={1.5} />
      </TouchableOpacity>
    </View>
  );

  if (view.tag !== "choose-service") {
    const isDetail = view.tag === "iqub-detail" || view.tag === "iddir-detail";

    return (
      <SafeAreaView style={styles.safe}>
        <SubHeader
          title={viewTitle(view)}
          leftIcon={isDetail || view.tag === "create-iqub" || view.tag === "create-iddir" || view.tag === "join-iqub" ? ArrowLeft01Icon : Menu01Icon}
          onBack={() => {
            if (isDetail && view.tag === "iqub-detail") goIqubList();
            else if (isDetail && view.tag === "iddir-detail") goIddirList();
            else goHome();
          }}
        />
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: 160 }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {view.tag === "iqub-list" && <IqubGroupList onSelect={(group) => setView({ tag: "iqub-detail", group })} onCreate={() => setView({ tag: "create-iqub" })} onJoin={() => setView({ tag: "join-iqub" })} />}
          {view.tag === "iddir-list" && <IddirGroupList onSelect={(group) => setView({ tag: "iddir-detail", group })} />}
          {view.tag === "create-iqub" && <CreateIqubForm onDone={goIqubList} />}
          {view.tag === "create-iddir" && <CreateIddirForm onDone={goIddirList} />}
          {view.tag === "join-iqub" && <JoinGroupForm groupId="" onJoined={goIqubList} />}
          {view.tag === "iqub-detail" && <IqubGroupDetail group={view.group} currentUserId={user?.userId ?? ""} onBack={goIqubList} />}
          {view.tag === "iddir-detail" && <IddirGroupDetail group={view.group} onBack={goIddirList} />}
        </ScrollView>
        {view.tag === "iqub-list" && (
          <TouchableOpacity
            style={styles.fab}
            onPress={() => setView({ tag: "create-iqub" })}
            activeOpacity={0.8}
          >
            <Text style={styles.fabIcon}>+</Text>
          </TouchableOpacity>
        )}
      </SafeAreaView>
    );
  }

  // Choose a Service UI
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.mainHeader}>
        <TouchableOpacity style={styles.menuBtn}>
          <HugeiconsIcon icon={Menu01Icon} size={24} color={colors.text} strokeWidth={1.5} />
        </TouchableOpacity>
        <Text style={styles.mainTitle}>Choose a Service</Text>
        <TouchableOpacity style={styles.iconBtn}>
          <HugeiconsIcon icon={Notification01Icon} size={24} color={colors.text} strokeWidth={1.5} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>


        {/* Iqub Card */}
        <TouchableOpacity style={[styles.serviceCard, { backgroundColor: "#EBF1FC" }]} onPress={goIqubList}>
          <View style={styles.cardHeader}>
            <View style={[styles.cardIconWrapper, { backgroundColor: "#D8E4FA" }]}>
              <HugeiconsIcon icon={UserGroupIcon} size={32} color="#1B4FDE" strokeWidth={1.5} />
            </View>
            <View style={styles.cardHeaderTexts}>
              <Text style={[styles.cardTitle, { color: "#1B4FDE" }]}>Iqub (Savings)</Text>
              <Text style={styles.cardDesc}>Join or manage rotating savings groups and grow together.</Text>
            </View>
            <View style={[styles.arrowBtn, { backgroundColor: "#1B4FDE" }]}>
              <HugeiconsIcon icon={ArrowRight01Icon} size={20} color="#FFF" />
            </View>
          </View>

          <View style={styles.cardContent}>
            <View style={styles.bulletList}>
              <View style={styles.bulletRow}>
                <View style={[styles.bulletIconWrapper, { backgroundColor: "#D8E4FA" }]}>
                  <HugeiconsIcon icon={UserGroupIcon} size={14} color="#1B4FDE" />
                </View>
                <Text style={styles.bulletItem}>Rotating savings groups</Text>
              </View>
              <View style={styles.bulletRow}>
                <View style={[styles.bulletIconWrapper, { backgroundColor: "#D8E4FA" }]}>
                  <HugeiconsIcon icon={Shield01Icon} size={14} color="#1B4FDE" />
                </View>
                <Text style={styles.bulletItem}>Secure contributions</Text>
              </View>
              <View style={styles.bulletRow}>
                <View style={[styles.bulletIconWrapper, { backgroundColor: "#D8E4FA" }]}>
                  <HugeiconsIcon icon={Notification01Icon} size={14} color="#1B4FDE" />
                </View>
                <Text style={styles.bulletItem}>Build financial trust</Text>
              </View>
            </View>
          </View>

          <Image
            source={require("../../assets/images/iqub_card.png")}
            style={[styles.cardIllustration, { width: 170, height: 115 }]}
            resizeMode="cover"
          />
        </TouchableOpacity>

        {/* Iddir Card */}
        <TouchableOpacity style={[styles.serviceCard, { backgroundColor: "#FDF5E6" }]} onPress={goIddirList}>
          <View style={styles.cardHeader}>
            <View style={[styles.cardIconWrapper, { backgroundColor: "#FBEAC8" }]}>
              <HugeiconsIcon icon={Shield01Icon} size={32} color="#D97706" strokeWidth={1.5} />
            </View>
            <View style={styles.cardHeaderTexts}>
              <Text style={[styles.cardTitle, { color: "#D97706" }]}>Iddir (Insurance)</Text>
              <Text style={styles.cardDesc}>Get mutual protection and support each other in times of need.</Text>
            </View>
            <View style={[styles.arrowBtn, { backgroundColor: "#D97706" }]}>
              <HugeiconsIcon icon={ArrowRight01Icon} size={20} color="#FFF" />
            </View>
          </View>

          <View style={styles.cardContent}>
            <View style={styles.bulletList}>
              <View style={styles.bulletRow}>
                <View style={[styles.bulletIconWrapper, { backgroundColor: "#FBEAC8" }]}>
                  <HugeiconsIcon icon={UserGroupIcon} size={14} color="#D97706" />
                </View>
                <Text style={styles.bulletItem}>Mutual aid groups</Text>
              </View>
              <View style={styles.bulletRow}>
                <View style={[styles.bulletIconWrapper, { backgroundColor: "#FBEAC8" }]}>
                  <HugeiconsIcon icon={Shield01Icon} size={14} color="#D97706" />
                </View>
                <Text style={styles.bulletItem}>Health & life coverage</Text>
              </View>
              <View style={styles.bulletRow}>
                <View style={[styles.bulletIconWrapper, { backgroundColor: "#FBEAC8" }]}>
                  <HugeiconsIcon icon={Notification01Icon} size={14} color="#D97706" />
                </View>
                <Text style={styles.bulletItem}>Claims support</Text>
              </View>
            </View>
          </View>

          <Image
            source={require("../../assets/images/idir_card.png")}
            style={[styles.cardIllustration, { width: 170, height: 124 }]}
            resizeMode="cover"
          />
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#FFFFFF" },
  mainHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  menuBtn: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: "#FFF", alignItems: "center", justifyContent: "center",
    borderWidth: 1, borderColor: "#E5E7EB",
  },
  mainTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.text,
  },
  iconBtn: {
    width: 48, height: 48, borderRadius: 24,
    backgroundColor: "#F3F4F6", alignItems: "center", justifyContent: "center",
  },
  subHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  subTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.text,
  },
  content: { paddingHorizontal: 20, paddingBottom: 100 },
  welcomeSection: {
    marginBottom: 24,
  },
  welcomeTitle: {
    fontSize: 28,
    fontWeight: "800",
    color: colors.text,
    marginBottom: 4,
  },
  welcomeSubtitle: {
    fontSize: 15,
    color: colors.textSecondary,
  },
  serviceCard: {
    borderRadius: 24,
    padding: 24,
    marginBottom: 20,
    overflow: "hidden",
    position: "relative",
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: 20,
    gap: 12,
  },
  cardIconWrapper: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  cardHeaderTexts: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: "800",
    marginBottom: 4,
  },
  cardDesc: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  arrowBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  cardContent: {
    width: "60%",
    paddingBottom: 20,
    zIndex: 10,
  },
  bulletList: {
    gap: 12,
  },
  bulletRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  bulletIconWrapper: {
    width: 24,
    height: 24,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  bulletItem: {
    fontSize: 13,
    fontWeight: "500",
    color: colors.text,
  },
  cardIllustration: {
    position: "absolute",
    right: 0,
    bottom: 0,
  },
  fab: {
    position: "absolute",
    bottom: 140,
    right: 20,
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#1B4FDE",
    alignItems: "center",
    justifyContent: "center",
    ...shadow.md,
  },
  fabIcon: {
    color: "#FFF",
    fontSize: 36,
    fontWeight: "400",
    marginTop: -4,
  },
});
