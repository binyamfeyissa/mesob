/**
 * Iqub groups — reimagination.
 * Hero is the next real due date (Countdown) over a Donut of the pool
 * collected vs still to collect across live cycles. No search/filter stack.
 * Queries, invitation mutation and routing preserved exactly.
 */
import React, { useCallback, useMemo } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import type { IqubGroupData } from "./IqubGroupDetail";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "../../api/client";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { Cancel01Icon, CheckmarkCircle02Icon, Notification03Icon, UserGroupIcon } from "@hugeicons/core-free-icons";
import { useAuthStore } from "../../lib/authStore";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { Countdown } from "../../components/kinetik/countdown";
import { DonutChart } from "../../components/kinetik/donut-chart";
import { EmptyState } from "../../components/kinetik/empty-state";
import { NoticeBar } from "../../components/kinetik/notice-bar";
import { Skeleton, SkeletonGroup } from "../../components/kinetik/skeleton-sweep";
import { SwipeRow } from "../../components/kinetik/swipe-row";
import { Card, formatETB, useToast } from "../../components/mesob";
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

  // Hero data, straight from the groups payload — nothing invented.
  const hero = useMemo(() => {
    let collected = 0;
    let remaining = 0;
    let next: { name: string; due: Date; amount: number } | null = null;
    for (const g of groups as any[]) {
      const cycleMinor = Number(g.cycle_minor) || 0;
      const paid = Number(g.cycle?.paid) || 0;
      const total = Number(g.cycle?.total ?? g.member_limit) || 0;
      if (g.cycle?.id && cycleMinor > 0 && total > 0) {
        collected += cycleMinor * Math.min(paid, total);
        remaining += cycleMinor * Math.max(0, total - paid);
      }
      const rawDue = g.cycle?.due_date ?? g.next_collection ?? g.next_collection_at;
      const due = rawDue ? new Date(rawDue) : null;
      if (due && !Number.isNaN(due.getTime()) && due.getTime() > Date.now()) {
        if (!next || due.getTime() < next.due.getTime()) {
          next = { name: String(g.name ?? ""), due, amount: cycleMinor };
        }
      }
    }
    return { collected, remaining, next };
  }, [groups]);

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
      {isLoading ? (
        <SkeletonGroup accessibilityLabel={t("common.loading")}>
          <View style={styles.skeletons}>
            <Skeleton height={210} radius={24} />
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} height={118} radius={20} />
            ))}
          </View>
        </SkeletonGroup>
      ) : isError ? (
        <EmptyState
          title={t("groups.loadError")}
          description={t("groups.loadErrorText")}
          action={{ label: t("groups.retry"), onPress: () => refetch() }}
        />
      ) : (
        <>
          {groups.length > 0 && (hero.next || hero.collected + hero.remaining > 0) && (
            <Card>
              {hero.next && (
                <View style={styles.heroTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.heroLabel, { color: colors.warning }]}>
                      {t("groups.nextDue").toUpperCase()}
                    </Text>
                    <Text numberOfLines={1} style={[styles.heroName, { color: colors.text }]}>
                      {hero.next.name}
                    </Text>
                    <Text style={[styles.heroSub, { color: colors.textMuted }]}>
                      {t("groups.nextCollection")} ·{" "}
                      {hero.next.due.toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                      {hero.next.amount > 0
                        ? ` · ETB ${formatETB(hero.next.amount, 0)}`
                        : ""}
                    </Text>
                  </View>
                </View>
              )}
              {hero.next && (
                <Countdown
                  to={hero.next.due}
                  labels={{
                    days: t("countdown.days"),
                    hours: t("countdown.hours"),
                    minutes: t("countdown.minutes"),
                    seconds: t("countdown.seconds"),
                  }}
                  liveLabel={t("countdown.dueNow")}
                />
              )}
              {hero.collected + hero.remaining > 0 && (
                <View style={styles.donutWrap}>
                  <DonutChart
                    accessibilityLabel={t("groups.totalPool")}
                    centerLabel={t("groups.totalPool")}
                    size={168}
                    thickness={16}
                    formatValue={(v) => `ETB ${formatETB(v, 0)}`}
                    data={[
                      { label: t("groups.collected"), value: hero.collected, color: colors.azure },
                      { label: t("groups.remaining"), value: hero.remaining, color: colors.warning },
                    ]}
                  />
                </View>
              )}
            </Card>
          )}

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
                        style={[styles.acceptBtn, { backgroundColor: colors.azure }]}
                      >
                        <Text style={[styles.acceptText, { color: colors.onAzure }]}>{t("groups.accept")}</Text>
                      </Pressable>
                    </View>
                  </Card>
                </SwipeRow>
              ))}
            </View>
          )}

          {groups.length === 0 ? (
            <EmptyState
              title={t("groups.noIqub")}
              description={t("groups.noIqubText")}
              icon={<HugeiconsIcon icon={UserGroupIcon} size={22} color={colors.azure} strokeWidth={1.8} />}
              action={onCreate ? { label: t("groups.createIqub"), onPress: onCreate } : undefined}
              secondaryAction={onJoin ? { label: t("groups.joinWithCode"), onPress: onJoin } : undefined}
            />
          ) : (
            groups.map((item: IqubGroupData, index: number) => {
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
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 128, gap: 12 },
  heroTop: { flexDirection: "row", alignItems: "flex-start", gap: 12, marginBottom: 12 },
  heroLabel: { fontSize: 11, fontWeight: "800", letterSpacing: 1.6 },
  heroName: { fontSize: 20, fontWeight: "800", letterSpacing: -0.4, marginTop: 3 },
  heroSub: { fontSize: 12.5, marginTop: 3, lineHeight: 17 },
  donutWrap: { alignItems: "center", marginTop: 16 },
  invites: { gap: 10 },
  inviteName: { fontSize: 15, fontWeight: "800" },
  inviteDesc: { fontSize: 13, marginTop: 4, lineHeight: 18 },
  inviteActions: { flexDirection: "row", gap: 10, marginTop: 14 },
  declineBtn: { flex: 1, minHeight: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  declineText: { fontSize: 13.5, fontWeight: "800" },
  acceptBtn: { flex: 1, minHeight: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  acceptText: { fontSize: 13.5, fontWeight: "800" },
  skeletons: { gap: 14 },
});
