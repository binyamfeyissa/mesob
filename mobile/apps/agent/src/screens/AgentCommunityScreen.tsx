/**
 * Agent community hub — Kinetik Phase 3, gold-led clean cards.
 * Shared iqub/iddir feature screens are imported as-is (another group's);
 * only the hub chrome, headers and create FAB are restyled here.
 */
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { HugeiconsIcon } from "@hugeicons/react-native";
import {
  Add01Icon, Notification01Icon, Shield01Icon, UserGroupIcon,
} from "@hugeicons/core-free-icons";
import { IqubGroupList } from "../../../../src/features/iqub/IqubGroupList";
import { IddirGroupList } from "../../../../src/features/iddir/IddirGroupList";
import { IqubGroupDetail, type IqubGroupData } from "../../../../src/features/iqub/IqubGroupDetail";
import { IddirGroupDetail, type IddirGroupData } from "../../../../src/features/iddir/IddirGroupDetail";
import { CreateIqubForm } from "../../../../src/features/iqub/CreateIqubForm";
import { CreateIddirForm } from "../../../../src/features/iddir/CreateIddirForm";
import { useAuthStore } from "../../../../src/lib/authStore";
import { useKinetikTheme } from "../../../../src/lib/kinetik/tokens/theme";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Card, Header, IconButton, Screen } from "../../../../src/components/mesob";
import { useT } from "../../../../src/i18n";

type CommMode =
  | { tag: "hub" }
  | { tag: "iqub-list" }
  | { tag: "iddir-list" }
  | { tag: "create-iqub" }
  | { tag: "create-iddir" }
  | { tag: "iqub-detail"; group: IqubGroupData }
  | { tag: "iddir-detail"; group: IddirGroupData };

export function AgentCommunityScreen() {
  const t = useT();
  const router = useRouter();
  const { colors } = useKinetikTheme();
  const { user } = useAuthStore();
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<CommMode>({ tag: "hub" });

  const goHub = () => setMode({ tag: "hub" });
  const goIqubList = () => setMode({ tag: "iqub-list" });
  const goIddirList = () => setMode({ tag: "iddir-list" });

  const notificationsBtn = (
    <IconButton
      icon={Notification01Icon}
      label={t("home.notifications")}
      onPress={() => router.push("/notifications" as never)}
    />
  );

  if (mode.tag !== "hub") {
    const isCreate = mode.tag === "create-iqub" || mode.tag === "create-iddir";
    const isDetail = mode.tag === "iqub-detail" || mode.tag === "iddir-detail";
    const isIqub = mode.tag === "iqub-list" || mode.tag === "create-iqub" || mode.tag === "iqub-detail";

    const title =
      mode.tag === "iqub-list" ? t("agent.commIqubFull")
      : mode.tag === "iddir-list" ? t("agent.commIddirFull")
      : mode.tag === "create-iqub" ? t("agent.commCreateIqubFull")
      : mode.tag === "create-iddir" ? t("agent.commCreateIddirFull")
      : mode.group.name;

    return (
      <View style={[styles.subRoot, { backgroundColor: colors.background, paddingTop: insets.top + 12 }]}>
        <View style={styles.subHeader}>
        <Header
          title={title}
          onBack={() => {
            if (isDetail || isCreate) {
              if (mode.tag === "iqub-detail" || mode.tag === "create-iqub") goIqubList();
              else goIddirList();
            } else {
              goHub();
            }
          }}
          right={notificationsBtn}
        />
        </View>
        <View style={{ flex: 1 }}>
          {mode.tag === "iqub-list" ? (
            <IqubGroupList
              onSelect={(group) => setMode({ tag: "iqub-detail", group })}
              onCreate={() => setMode({ tag: "create-iqub" })}
            />
          ) : null}
          {mode.tag === "iddir-list" ? (
            <IddirGroupList
              onSelect={(group) => setMode({ tag: "iddir-detail", group })}
              onCreate={() => setMode({ tag: "create-iddir" })}
            />
          ) : null}
          {mode.tag === "create-iqub" ? <CreateIqubForm onDone={goIqubList} /> : null}
          {mode.tag === "create-iddir" ? <CreateIddirForm onDone={goIddirList} /> : null}
          {mode.tag === "iqub-detail" ? (
            <IqubGroupDetail group={mode.group} currentUserId={user?.userId ?? ""} onBack={goIqubList} />
          ) : null}
          {mode.tag === "iddir-detail" ? (
            <IddirGroupDetail group={mode.group} onBack={goIddirList} />
          ) : null}
        </View>

        {!isCreate && !isDetail ? (
          <Pressable
            style={[styles.fab, { backgroundColor: colors.ember }]}
            onPress={() => setMode({ tag: isIqub ? "create-iqub" : "create-iddir" })}
            accessibilityRole="button"
            accessibilityLabel={isIqub ? t("agent.commCreateIqub") : t("agent.commCreateIddir")}
          >
            <HugeiconsIcon icon={Add01Icon} size={20} color={colors.onEmber} strokeWidth={2.4} />
            <Text style={[styles.fabText, { color: colors.onEmber }]}>
              {isIqub ? t("agent.commCreateIqub") : t("agent.commCreateIddir")}
            </Text>
          </Pressable>
        ) : null}
      </View>
    );
  }

  const cards = [
    {
      key: "iqub",
      icon: UserGroupIcon,
      title: t("agent.commIqub"),
      desc: t("agent.commIqubDesc"),
      bullets: [t("agent.commRotating"), t("agent.commSecureContrib")],
      onPress: goIqubList,
    },
    {
      key: "iddir",
      icon: Shield01Icon,
      title: t("agent.commIddir"),
      desc: t("agent.commIddirDesc"),
      bullets: [t("agent.commMutualAid"), t("agent.commEmergency")],
      onPress: goIddirList,
    },
  ];

  return (
    <Screen>
      <Header title={t("agent.commTitle")} subtitle={t("agent.commSub")} right={notificationsBtn} />
      <View style={styles.cards}>
        {cards.map((card) => (
          <Pressable
            key={card.key}
            onPress={card.onPress}
            accessibilityRole="button"
            accessibilityLabel={card.title}
          >
            <Card>
              <View style={styles.cardHead}>
                <View style={[styles.cardIcon, { backgroundColor: colors.emberSoft }]}>
                  <HugeiconsIcon icon={card.icon} size={26} color={colors.ember} strokeWidth={1.8} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.cardTitle, { color: colors.text }]}>{card.title}</Text>
                  <Text style={[styles.cardDesc, { color: colors.textMuted }]}>{card.desc}</Text>
                </View>
              </View>
              <View style={styles.bullets}>
                {card.bullets.map((b) => (
                  <View key={b} style={styles.bulletRow}>
                    <View style={[styles.bulletDot, { backgroundColor: colors.ember }]} />
                    <Text style={[styles.bulletText, { color: colors.text }]}>{b}</Text>
                  </View>
                ))}
              </View>
            </Card>
          </Pressable>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  subRoot: { flex: 1 },
  subHeader: { paddingHorizontal: 20 },
  cards: { gap: 14 },
  cardHead: { flexDirection: "row", alignItems: "flex-start", gap: 14 },
  cardIcon: {
    width: 52, height: 52, borderRadius: 17, alignItems: "center", justifyContent: "center",
  },
  cardTitle: { fontSize: 18, fontWeight: "800", letterSpacing: -0.3 },
  cardDesc: { fontSize: 12.5, lineHeight: 18, marginTop: 3 },
  bullets: { marginTop: 16, gap: 8 },
  bulletRow: { flexDirection: "row", alignItems: "center", gap: 9 },
  bulletDot: { width: 7, height: 7, borderRadius: 4 },
  bulletText: { fontSize: 13, fontWeight: "600" },
  fab: {
    position: "absolute", right: 20, bottom: 118,
    flexDirection: "row", alignItems: "center", gap: 6,
    paddingHorizontal: 18, height: 48, borderRadius: 24,
  },
  fabText: { fontSize: 13, fontWeight: "800" },
});
