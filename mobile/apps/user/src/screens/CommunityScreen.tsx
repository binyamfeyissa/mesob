/**
 * Groups — reimagination.
 * One quiet head: title, simple Iqub/Iddir segment, and the three actions
 * (Create Iqub / Create Iddir / Join with code) as tiles in the layout.
 * No floating menu, no search/filter stack. Detail, create and join views
 * own their single back button; this screen adds no second header.
 * Internal routing preserved: list -> detail / create / join.
 */
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HugeiconsIcon } from "@hugeicons/react-native";
import type { IconSvgElement } from "@hugeicons/react-native";
import { Login02Icon, Shield01Icon, UserGroupIcon } from "@hugeicons/core-free-icons";
import { IqubGroupList } from "../../../../src/features/iqub/IqubGroupList";
import { IddirDashboard } from "../../../../src/features/iddir/IddirDashboard";
import { IqubGroupDetail, type IqubGroupData } from "../../../../src/features/iqub/IqubGroupDetail";
import { IddirGroupDetail, type IddirGroupData } from "../../../../src/features/iddir/IddirGroupDetail";
import { CreateIqubForm } from "../../../../src/features/iqub/CreateIqubForm";
import { CreateIddirForm } from "../../../../src/features/iddir/CreateIddirForm";
import { JoinGroupForm } from "../../../../src/features/iqub/JoinGroupForm";
import { useAuthStore } from "../../../../src/lib/authStore";
import { useKinetikTheme } from "../../../../src/lib/kinetik/tokens/theme";
import { SegmentBar } from "../../../../src/components/kinetik/segment-bar";
import { WordCascade } from "../../../../src/components/kinetik/word-cascade";
import { useT } from "../../../../src/i18n";

type CommView =
  | { tag: "iqub-list" }
  | { tag: "iddir-list" }
  | { tag: "create-iqub" }
  | { tag: "create-iddir" }
  | { tag: "join-iqub" }
  | { tag: "iqub-detail"; group: IqubGroupData }
  | { tag: "iddir-detail"; group: IddirGroupData };

export function CommunityScreen() {
  const t = useT();
  const { colors } = useKinetikTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuthStore();
  const [view, setView] = useState<CommView>({ tag: "iqub-list" });

  const goIqubList = () => setView({ tag: "iqub-list" });
  const goIddirList = () => setView({ tag: "iddir-list" });
  const isList = view.tag === "iqub-list" || view.tag === "iddir-list";
  const segment = view.tag === "iddir-list" ? "iddir" : "iqub";

  if (!isList) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background }]}>
        {view.tag === "create-iqub" && <CreateIqubForm onDone={goIqubList} />}
        {view.tag === "create-iddir" && <CreateIddirForm onDone={goIddirList} />}
        {view.tag === "join-iqub" && (
          <JoinGroupForm groupId="" onJoined={goIqubList} onBack={goIqubList} />
        )}
        {view.tag === "iqub-detail" && (
          <IqubGroupDetail group={view.group} currentUserId={user?.userId ?? ""} onBack={goIqubList} />
        )}
        {view.tag === "iddir-detail" && (
          <IddirGroupDetail group={view.group} onBack={goIddirList} />
        )}
      </View>
    );
  }

  const actions: { key: string; label: string; icon: IconSvgElement; gold?: boolean; onPress: () => void }[] = [
    {
      key: "create-iqub",
      label: t("groups.createIqub"),
      icon: UserGroupIcon,
      onPress: () => setView({ tag: "create-iqub" }),
    },
    {
      key: "create-iddir",
      label: t("groups.createIddir"),
      icon: Shield01Icon,
      gold: true,
      onPress: () => setView({ tag: "create-iddir" }),
    },
    {
      key: "join",
      label: t("groups.joinWithCode"),
      icon: Login02Icon,
      onPress: () => setView({ tag: "join-iqub" }),
    },
  ];

  return (
    <View
      style={[
        styles.root,
        { backgroundColor: colors.background, paddingTop: insets.top + 14 },
      ]}
    >
      <View style={styles.head}>
        <WordCascade
          text={t("groups.title")}
          style={[styles.title, { color: colors.text }]}
        />
        <SegmentBar
          label={t("groups.choose")}
          value={segment}
          onChange={(v) => (v === "iddir" ? goIddirList() : goIqubList())}
          options={[
            { value: "iqub", label: t("groups.iqub") },
            { value: "iddir", label: t("groups.iddir") },
          ]}
        />
        <View style={styles.actions}>
          {actions.map((a) => (
            <Pressable
              key={a.key}
              onPress={a.onPress}
              accessibilityRole="button"
              accessibilityLabel={a.label}
              style={({ pressed }) => [
                styles.tile,
                {
                  backgroundColor: a.gold ? colors.warning : colors.azure,
                  opacity: pressed ? 0.88 : 1,
                },
              ]}
            >
              <HugeiconsIcon
                icon={a.icon}
                size={21}
                color={a.gold ? "#1A1200" : colors.onAzure}
                strokeWidth={1.9}
              />
              <Text
                numberOfLines={2}
                style={[styles.tileLabel, { color: a.gold ? "#1A1200" : colors.onAzure }]}
              >
                {a.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={{ flex: 1 }}>
        {view.tag === "iqub-list" && (
          <IqubGroupList
            onSelect={(group) => setView({ tag: "iqub-detail", group })}
            onCreate={() => setView({ tag: "create-iqub" })}
            onJoin={() => setView({ tag: "join-iqub" })}
          />
        )}
        {view.tag === "iddir-list" && (
          <IddirDashboard
            onCreateIddir={() => setView({ tag: "create-iddir" })}
            onSelectGroup={(group) => setView({ tag: "iddir-detail", group })}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  head: { paddingHorizontal: 20, gap: 14, paddingBottom: 6 },
  title: { fontSize: 30, fontWeight: "800", letterSpacing: -0.7 },
  actions: { flexDirection: "row", gap: 10 },
  tile: {
    flex: 1,
    minHeight: 74,
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 12,
    justifyContent: "space-between",
    gap: 8,
  },
  tileLabel: { fontSize: 13, fontWeight: "800", lineHeight: 16 },
});
