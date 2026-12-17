/** Iqub groups list — Kinetik Phase 2. Same queries/mutations as before. */
import React, { useCallback, useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import type { IqubGroupData } from "./IqubGroupDetail";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "../../api/client";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { Add01Icon, Cancel01Icon, CheckmarkCircle02Icon, Login02Icon, Notification03Icon } from "@hugeicons/core-free-icons";
import { useAuthStore } from "../../lib/authStore";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { EmptyState } from "../../components/kinetik/empty-state";
import { FilterChips } from "../../components/kinetik/filter-chips";
import { NoticeBar } from "../../components/kinetik/notice-bar";
import { SearchMorph } from "../../components/kinetik/search-morph";
import { Skeleton, SkeletonGroup } from "../../components/kinetik/skeleton-sweep";
import { SwipeRow } from "../../components/kinetik/swipe-row";
import { Card, StatusPill, TAB_BAR_CLEARANCE, useToast } from "../../components/mesob";
import { useT } from "../../i18n";
import { IqubGroupCard } from "./IqubGroupCard";

export interface IqubGroup {
  group_id: string;
  name: string;
  cycle_minor: number;
  frequency: string;
  member_limit: number;
  cycle: {
    id: string;
    number: number;
    paid: number;
    total: number;
    next_payout_member: string;
    due_date: string;
  };
}

interface Invitation {
  id: string;
  group_id?: string;
  group_name?: string;
  inviter_name?: string;
  created_at?: string;
}

interface IqubGroupListProps {
  onSelect?: (group: IqubGroupData) => void;
  onCreate?: () => void;
  onJoin?: () => void;
}

export function IqubGroupList({ onSelect, onCreate, onJoin }: IqubGroupListProps) {
  const t = useT();
  const toast = useToast();
  const { colors } = useKinetikTheme();
  const router = useRouter();
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<string[]>(["all"]);

  const { data: invitesData, isLoading: invitationsLoading } = useQuery({
    queryKey: ["iqub-invitations"],
    queryFn: () => apiFetch<{ data: Invitation[] }>("/iqub/invitations"),
  });
  const invitations = invitesData?.data ?? [];

  const respondMutation = useMutation({
    mutationFn: async ({ id, accept }: { id: string; accept: boolean }) => {
      await apiFetch(`/iqub/invitations/${id}/${accept ? "accept" : "reject"}`, { method: "POST" });
    },
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: ["iqub-invitations"] });
      queryClient.invalidateQueries({ queryKey: ["iqub-groups"] });
      toast.show({
        title: vars.accept ? t("groups.joined") : t("groups.decline"),
        tone: vars.accept ? "success" : "neutral",
      });
    },
    onError: (e: any) => {
      toast.show({ title: t("groups.failed"), description: e?.message, tone: "danger" });
    },
  });

  const { data, isLoading: groupsLoading, isFetching: groupsFetching, isError, refetch } = useQuery({
    queryKey: ["iqub-groups"],
    queryFn: () => apiFetch<{ data: IqubGroupData[] }>("/iqub/groups"),
  });

  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch])
  );

  const groups = data?.data ?? [];
  const isLoading = invitationsLoading || groupsLoading || (groupsFetching && groups.length === 0);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return groups.filter((g: any) => {
      if (q && !String(g.name ?? "").toLowerCase().includes(q)) return false;
      const f = filter[0] ?? "all";
      if (f === "all") return true;
      const status = String(g.status ?? g.group_status ?? g.cycle?.status ?? "active").toLowerCase();
      const active = status === "active" || status === "running" || status === "ongoing";
      return f === "active" ? active : !active;
    });
  }, [groups, query, filter]);

  const handleSelect = (item: IqubGroupData) => {
    if (onSelect) {
      onSelect(item);
      return;
    }
    router.push(`/(tabs)/community/iqub/${item.group_id}`);
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl refreshing={groupsLoading} onRefresh={refetch} tintColor={colors.azure} />
      }
    >
      <View style={styles.sectionHeader}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{t("groups.yourIqub")}</Text>
          <Text style={[styles.sectionSub, { color: colors.textMuted }]}>{t("groups.yourIqubSub")}</Text>
        </View>
        {onJoin && (
          <Pressable
            onPress={onJoin}
            accessibilityRole="button"
            style={[styles.joinBtn, { backgroundColor: colors.azureSoft }]}
          >
            <HugeiconsIcon icon={Login02Icon} size={16} color={colors.azure} strokeWidth={1.8} />
            <Text style={[styles.joinText, { color: colors.azure }]}>{t("groups.joinCode")}</Text>
          </Pressable>
        )}
      </View>

      <SearchMorph value={query} onChangeText={setQuery} placeholder={t("groups.search")} />
      <FilterChips
        accessibilityLabel={t("groups.filterAll")}
        value={filter}
        onValueChange={(v) => setFilter(v.length ? [v[v.length - 1]!] : ["all"])}
        options={[
          { value: "all", label: t("groups.filterAll"), count: groups.length },
          { value: "active", label: t("groups.filterActive") },
          { value: "other", label: t("groups.unknown") },
        ]}
      />

      {invitations.length > 0 && (
        <View style={styles.invites}>
          <NoticeBar
            messages={[{ text: `${t("groups.invitations")} · ${t("groups.invitationCount", { count: invitations.length })}` }]}
            leading={<HugeiconsIcon icon={Notification03Icon} size={17} color={colors.onAzure} strokeWidth={1.8} />}
          />
          {invitations.map((invitation) => (
            <SwipeRow
              key={invitation.id}
              accessibilityLabel={invitation.group_name || t("groups.iqubInvitation")}
              leading={{
                key: "accept",
                label: t("groups.accept"),
                tone: "success",
                icon: (c) => <HugeiconsIcon icon={CheckmarkCircle02Icon} size={18} color={c} />,
                onPress: () => respondMutation.mutate({ id: invitation.id, accept: true }),
              }}
              trailing={[
                {
                  key: "decline",
                  label: t("groups.decline"),
                  tone: "danger",
                  icon: (c) => <HugeiconsIcon icon={Cancel01Icon} size={18} color={c} />,
                  onPress: () => respondMutation.mutate({ id: invitation.id, accept: false }),
                },
              ]}
            >
              <Card>
                <Text style={[styles.inviteName, { color: colors.text }]}>
                  {invitation.group_name || t("groups.iqubInvitation")}
                </Text>
                <Text style={[styles.inviteDesc, { color: colors.textMuted }]}>
                  {invitation.inviter_name
                    ? t("groups.invitedBy", { name: invitation.inviter_name })
                    : t("groups.invitedGeneric")}
                </Text>
                <View style={styles.inviteActions}>
                  <Pressable
                    disabled={respondMutation.isPending}
                    onPress={() => respondMutation.mutate({ id: invitation.id, accept: false })}
                    accessibilityRole="button"
                    style={[styles.declineBtn, { backgroundColor: colors.surfaceSunken }]}
                  >
                    <Text style={[styles.declineText, { color: colors.text }]}>{t("groups.decline")}</Text>
                  </Pressable>
                  <Pressable
                    disabled={respondMutation.isPending}
                    onPress={() => respondMutation.mutate({ id: invitation.id, accept: true })}
                    accessibilityRole="button"
                    style={[styles.acceptBtn, { backgroundColor: colors.ember }]}
                  >
                    <Text style={[styles.acceptText, { color: colors.onEmber }]}>{t("groups.accept")}</Text>
                  </Pressable>
                </View>
              </Card>
            </SwipeRow>
          ))}
        </View>
      )}

      {!isLoading && groups.length > 0 && (
        <View style={styles.countRow}>
          <StatusPill label={t("groups.activeGroups", { count: groups.length })} tone="success" />
        </View>
      )}

      {isLoading ? (
        <SkeletonGroup accessibilityLabel={t("common.loading")}>
          <View style={styles.skeletons}>
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} height={132} radius={20} />
            ))}
          </View>
        </SkeletonGroup>
      ) : isError ? (
        <EmptyState
          title={t("groups.loadError")}
          description={t("groups.loadErrorText")}
          action={{ label: t("groups.retry"), onPress: () => refetch() }}
        />
      ) : groups.length === 0 ? (
        <EmptyState
          title={t("groups.noIqub")}
          description={t("groups.noIqubText")}
          icon={<HugeiconsIcon icon={Add01Icon} size={22} color={colors.azure} strokeWidth={1.8} />}
          action={onCreate ? { label: t("groups.createIqub"), onPress: onCreate } : undefined}
          secondaryAction={onJoin ? { label: t("groups.joinWithCode"), onPress: onJoin } : undefined}
        />
      ) : visible.length === 0 ? (
        <EmptyState title={t("groups.noResults")} description={t("groups.noResultsText")} />
      ) : (
        visible.map((item: IqubGroupData, index: number) => {
          const itemWithRole = item as any;
          const isLeader =
            itemWithRole.leader_id === user?.userId ||
            itemWithRole.role === "LEADER" ||
            itemWithRole.is_leader === true;
          return (
            <IqubGroupCard
              key={item.group_id || index}
              item={item}
              index={index}
              isLeader={isLeader}
              onPress={() => handleSelect(item)}
            />
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: TAB_BAR_CLEARANCE + 40, gap: 12 },
  sectionHeader: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  sectionTitle: { fontSize: 17, fontWeight: "800", letterSpacing: -0.3 },
  sectionSub: { fontSize: 12.5, marginTop: 3, lineHeight: 17 },
  joinBtn: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 999, paddingHorizontal: 14, minHeight: 40 },
  joinText: { fontSize: 13, fontWeight: "800" },
  invites: { gap: 10 },
  inviteName: { fontSize: 15, fontWeight: "800" },
  inviteDesc: { fontSize: 13, marginTop: 4, lineHeight: 18 },
  inviteActions: { flexDirection: "row", gap: 10, marginTop: 14 },
  declineBtn: { flex: 1, minHeight: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  declineText: { fontSize: 13.5, fontWeight: "800" },
  acceptBtn: { flex: 1, minHeight: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  acceptText: { fontSize: 13.5, fontWeight: "800" },
  countRow: { flexDirection: "row" },
  skeletons: { gap: 14 },
});
