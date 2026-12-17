/**
 * Groups (Community) — Kinetik Phase 2.
 * SegmentBar switches Iqub / Iddir lists; BloomMenu creates or joins.
 * Same internal views and props contracts as before.
 */
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HugeiconsIcon } from "@hugeicons/react-native";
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
import { BloomMenu } from "../../../../src/components/kinetik/bloom-menu";
import { Header, TAB_BAR_CLEARANCE } from "../../../../src/components/mesob";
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

  const title =
    view.tag === "create-iqub" ? t("groups.createIqub")
    : view.tag === "create-iddir" ? t("groups.createIddir")
    : view.tag === "join-iqub" ? t("groups.joinTitle")
    : view.tag === "iqub-detail" || view.tag === "iddir-detail" ? view.group.name
    : t("groups.title");

  const onBack = () => {
    if (view.tag === "iddir-detail" || view.tag === "create-iddir") goIddirList();
    else goIqubList();
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background, paddingTop: insets.top + 12 }]}>
      <View style={styles.head}>
        {isList ? (
          <>
            <Text style={[styles.title, { color: colors.text }]}>{t("groups.title")}</Text>
            <Text style={[styles.sub, { color: colors.textMuted }]}>{t("groups.chooseSub")}</Text>
            <SegmentBar
              label={t("groups.choose")}
              value={segment}
              onChange={(v) => (v === "iddir" ? goIddirList() : goIqubList())}
              options={[
                { value: "iqub", label: t("groups.iqub") },
                { value: "iddir", label: t("groups.iddir") },
              ]}
            />
          </>
        ) : (
          <Header title={title} onBack={onBack} />
        )}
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
            onSelectGroup={(groupId, groupName) =>
              setView({ tag: "iddir-detail", group: { group_id: groupId, name: groupName } as IddirGroupData })
            }
          />
        )}
        {view.tag === "create-iqub" && <CreateIqubForm onDone={goIqubList} />}
        {view.tag === "create-iddir" && <CreateIddirForm onDone={goIddirList} />}
        {view.tag === "join-iqub" && <JoinGroupForm groupId="" onJoined={goIqubList} />}
        {view.tag === "iqub-detail" && (
          <IqubGroupDetail group={view.group} currentUserId={user?.userId ?? ""} onBack={goIqubList} />
        )}
        {view.tag === "iddir-detail" && <IddirGroupDetail group={view.group} onBack={goIddirList} />}
      </View>

      {isList && (
        <BloomMenu
          accessibilityLabel={t("groups.createIqub")}
          style={[styles.bloom, { bottom: insets.bottom + TAB_BAR_CLEARANCE - 44 }]}
          actions={[
            {
              key: "create-iqub",
              label: t("groups.createIqub"),
              icon: <HugeiconsIcon icon={UserGroupIcon} size={20} color={colors.azure} strokeWidth={1.8} />,
              onPress: () => setView({ tag: "create-iqub" }),
            },
            {
              key: "create-iddir",
              label: t("groups.createIddir"),
              icon: <HugeiconsIcon icon={Shield01Icon} size={20} color={colors.azure} strokeWidth={1.8} />,
              onPress: () => setView({ tag: "create-iddir" }),
            },
            {
              key: "join",
              label: t("groups.joinWithCode"),
              icon: <HugeiconsIcon icon={Login02Icon} size={20} color={colors.azure} strokeWidth={1.8} />,
              onPress: () => setView({ tag: "join-iqub" }),
            },
          ]}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  head: { paddingHorizontal: 20, gap: 10, paddingBottom: 8 },
  title: { fontSize: 26, fontWeight: "800", letterSpacing: -0.5 },
  sub: { fontSize: 13.5, lineHeight: 19 },
  bloom: { position: "absolute", right: 16 },
});
