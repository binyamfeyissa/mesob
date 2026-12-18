/**
 * Groups — Agenda-style cards under a quiet title + Iqub/Iddir segment.
 * No big coloured tiles: a plus FAB above the tab bar expands into
 * Create Iqub / Create Iddir / Join with Code as labelled pills.
 * Home's Iqub / Iddir buttons land on the right segment via the
 * `segment` route param. Detail, create and join views own their
 * single back button; this screen adds no second header.
 * Internal routing preserved: list -> detail / create / join. A finished
 * create lands on the new group's detail screen (fetched by the id the
 * create flow returns); no id / fetch failure falls back to the list.
 */
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
} from "react-native-reanimated";
import { HugeiconsIcon } from "@hugeicons/react-native";
import type { IconSvgElement } from "@hugeicons/react-native";
import { Add01Icon, Login02Icon, Shield01Icon, UserGroupIcon } from "@hugeicons/core-free-icons";
import { IqubGroupList } from "../../../../src/features/iqub/IqubGroupList";
import { IddirGroupList } from "../../../../src/features/iddir/IddirGroupList";
import { IqubGroupDetail, type IqubGroupData } from "../../../../src/features/iqub/IqubGroupDetail";
import { IddirGroupDetail, type IddirGroupData } from "../../../../src/features/iddir/IddirGroupDetail";
import { CreateIqubForm } from "../../../../src/features/iqub/CreateIqubForm";
import { CreateIddirForm } from "../../../../src/features/iddir/CreateIddirForm";
import { JoinGroupForm } from "../../../../src/features/iqub/JoinGroupForm";
import { useAuthStore } from "../../../../src/lib/authStore";
import { apiFetch } from "../../../../src/api/client";
import { useKinetikTheme } from "../../../../src/lib/kinetik/tokens/theme";
import { useReduceMotion } from "../../../../src/lib/kinetik/hooks/use-reduce-motion";
import { spring } from "../../../../src/lib/kinetik/motion/motion";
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

const FAB_SIZE = 56;
const PILL_HEIGHT = 48;
const PILL_GAP = 10;

export function CommunityScreen() {
  const t = useT();
  const { colors } = useKinetikTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuthStore();
  const params = useLocalSearchParams<{ segment?: string }>();
  const [view, setView] = useState<CommView>({ tag: "iqub-list" });
  const [fabOpen, setFabOpen] = useState(false);
  const reduced = useReduceMotion();
  const open = useSharedValue(0);

  useEffect(() => {
    open.set(withSpring(fabOpen ? 1 : 0, spring(fabOpen ? "bouncy" : "snappy", reduced)));
  }, [fabOpen, open, reduced]);

  // Home Iqub / Iddir buttons push /community?segment=iqub|iddir.
  // Apply only when the param actually changes, so tapping the segment
  // by hand is never overridden by a stale param.
  const lastParam = useRef<string | undefined>(undefined);
  useEffect(() => {
    const seg = params.segment;
    if (seg === lastParam.current) return;
    lastParam.current = seg;
    if (seg === "iddir") setView({ tag: "iddir-list" });
    else if (seg === "iqub") setView({ tag: "iqub-list" });
  }, [params.segment]);

  const goIqubList = () => setView({ tag: "iqub-list" });
  const goIddirList = () => setView({ tag: "iddir-list" });

  // After create success: open the new group's detail, not the list.
  const openCreatedIqub = async (groupId?: string) => {
    if (!groupId) return goIqubList();
    try {
      const res = await apiFetch<{ data: IqubGroupData }>(`/iqub/groups/${groupId}`);
      if (res?.data?.group_id) return setView({ tag: "iqub-detail", group: res.data });
      const list = await apiFetch<{ data: IqubGroupData[] }>("/iqub/groups");
      const found = (list?.data ?? []).find((g) => g.group_id === groupId);
      if (found) return setView({ tag: "iqub-detail", group: found });
    } catch {
      // fall through to the list — the group exists there after refresh
    }
    goIqubList();
  };
  const openCreatedIddir = async (groupId?: string) => {
    if (!groupId) return goIddirList();
    try {
      const res = await apiFetch<{ data: IddirGroupData }>(`/iddir/groups/${groupId}`);
      if (res?.data?.group_id) return setView({ tag: "iddir-detail", group: res.data });
      const list = await apiFetch<{ data: IddirGroupData[] }>("/iddir/groups");
      const found = (list?.data ?? []).find((g) => g.group_id === groupId);
      if (found) return setView({ tag: "iddir-detail", group: found });
    } catch {
      // fall through to the list — the group exists there after refresh
    }
    goIddirList();
  };
  const isList = view.tag === "iqub-list" || view.tag === "iddir-list";
  const segment = view.tag === "iddir-list" ? "iddir" : "iqub";

  const plusStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${open.get() * 135}deg` }],
  }));

  if (!isList) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background }]}>
        {view.tag === "create-iqub" && <CreateIqubForm onDone={openCreatedIqub} />}
        {view.tag === "create-iddir" && <CreateIddirForm onDone={openCreatedIddir} />}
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

  // Nearest the FAB first.
  const actions: { key: string; label: string; icon: IconSvgElement; gold?: boolean; onPress: () => void }[] = [
    {
      key: "join",
      label: t("groups.joinWithCode"),
      icon: Login02Icon,
      onPress: () => setView({ tag: "join-iqub" }),
    },
    {
      key: "create-iddir",
      label: t("groups.createIddir"),
      icon: Shield01Icon,
      gold: true,
      onPress: () => setView({ tag: "create-iddir" }),
    },
    {
      key: "create-iqub",
      label: t("groups.createIqub"),
      icon: UserGroupIcon,
      onPress: () => setView({ tag: "create-iqub" }),
    },
  ];

  // Clear of the floating Liquid Tabs: tab bar (~64) + its bottom inset
  // + breathing room. ~104pt above the inset, 138pt on a home-bar phone.
  const fabBottom = insets.bottom + 104;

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
          <IddirGroupList
            onCreate={() => setView({ tag: "create-iddir" })}
            onSelect={(group) => setView({ tag: "iddir-detail", group })}
          />
        )}
      </View>

      {/* Tap-away backdrop, only while the FAB menu is open. */}
      {fabOpen ? (
        <Pressable
          style={styles.backdrop}
          onPress={() => setFabOpen(false)}
          accessibilityRole="button"
          accessibilityLabel={t("money.close")}
        />
      ) : null}

      {/* Plus FAB + expanding labelled actions. Labels sit in their own
          pills to the left of each action icon, over the backdrop —
          never over the cards at rest. No halo/blob. */}
      <View pointerEvents="box-none" style={[styles.fabWrap, { bottom: fabBottom }]}>
        {actions.map((a, i) => (
          <FabPill
            key={a.key}
            label={a.label}
            icon={a.icon}
            gold={a.gold}
            index={i}
            open={fabOpen}
            reduced={reduced}
            onPress={() => {
              setFabOpen(false);
              a.onPress();
            }}
          />
        ))}
        <Pressable
          onPress={() => setFabOpen((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel={`${t("groups.createIqub")} / ${t("groups.createIddir")} / ${t("groups.joinWithCode")}`}
          accessibilityState={{ expanded: fabOpen }}
          style={({ pressed }) => [
            styles.fab,
            { backgroundColor: colors.azure, opacity: pressed ? 0.9 : 1 },
          ]}
        >
          <Animated.View style={plusStyle}>
            <HugeiconsIcon icon={Add01Icon} size={26} color={colors.onAzure} strokeWidth={2.2} />
          </Animated.View>
        </Pressable>
      </View>
    </View>
  );
}

function FabPill({
  label, icon, gold, index, open, reduced, onPress,
}: {
  label: string;
  icon: IconSvgElement;
  gold?: boolean;
  index: number;
  open: boolean;
  reduced: boolean;
  onPress: () => void;
}) {
  const { colors } = useKinetikTheme();
  const p = useSharedValue(0);
  useEffect(() => {
    const to = withSpring(open ? 1 : 0, spring(open ? "bouncy" : "snappy", reduced));
    p.set(reduced ? to : withDelay((open ? index : 2 - index) * 36, to));
  }, [open, index, p, reduced]);
  const style = useAnimatedStyle(() => ({
    opacity: Math.max(0, Math.min(1, p.get() * 2)),
    transform: [
      { translateY: (1 - p.get()) * (PILL_HEIGHT + PILL_GAP) },
      { scale: 0.85 + p.get() * 0.15 },
    ],
  }));
  return (
    <Animated.View
      pointerEvents={open ? "auto" : "none"}
      accessibilityElementsHidden={!open}
      importantForAccessibility={open ? "auto" : "no-hide-descendants"}
      style={style}
    >
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={({ pressed }) => [
          styles.pill,
          {
            backgroundColor: colors.surfaceRaised,
            borderColor: colors.border,
            opacity: pressed ? 0.88 : 1,
          },
        ]}
      >
        <Text style={[styles.pillLabel, { color: colors.text }]} numberOfLines={1}>
          {label}
        </Text>
        <View
          style={[
            styles.pillIcon,
            { backgroundColor: gold ? "rgba(255, 200, 87, 0.18)" : colors.azureSoft },
          ]}
        >
          <HugeiconsIcon
            icon={icon}
            size={19}
            color={gold ? colors.warning : colors.azure}
            strokeWidth={1.9}
          />
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  head: { paddingHorizontal: 20, gap: 14, paddingBottom: 6 },
  title: { fontSize: 30, fontWeight: "800", letterSpacing: -0.7 },
  backdrop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.45)",
  },
  fabWrap: {
    position: "absolute",
    right: 20,
    alignItems: "flex-end",
    gap: PILL_GAP,
  },
  fab: {
    width: FAB_SIZE,
    height: FAB_SIZE,
    borderRadius: FAB_SIZE / 2,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.28,
    shadowRadius: 16,
    elevation: 8,
  },
  pill: {
    height: PILL_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderRadius: PILL_HEIGHT / 2,
    paddingLeft: 16,
    paddingRight: 6,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 6,
  },
  pillLabel: { fontSize: 14, fontWeight: "800" },
  pillIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
});
