/**
 * Notifications — real endpoints: GET /notify/in-app, unread-count,
 * PUT /notify/in-app/:id/read, PUT /notify/in-app/read-all.
 * No delete endpoint exists, so swipe only marks read (never removes).
 * Iqub invitation accept/reject kept from the previous screen.
 */
import { useCallback, useState } from "react";
import { Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { useRouter, useSegments } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { CheckmarkCircle02Icon, Notification01Icon } from "@hugeicons/core-free-icons";
import {
  useMarkNotificationRead, useNotifications, useUnreadNotificationsCount,
} from "../../api/notification";
import { apiFetch } from "../../api/client";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { EmptyState } from "../../components/kinetik/empty-state";
import { SwipeRow } from "../../components/kinetik/swipe-row";
import { Timeline } from "../../components/kinetik/timeline";
import { Header, Screen, StatusPill, useToast } from "../../components/mesob";
import { EntriesSkeleton } from "../wallet/TransactionList";
import { useNav } from "../../../apps/user/src/navigation/NavContext";
import { useT } from "../../i18n";

export function NotificationsScreen({ onBack }: { onBack?: () => void }) {
  const t = useT();
  const toast = useToast();
  const { colors } = useKinetikTheme();
  const router = useRouter();
  const segments = useSegments();
  const nav = useNav();
  const queryClient = useQueryClient();

  const { data, isLoading, isError, refetch, isRefetching } = useNotifications();
  const { data: unreadData, refetch: refetchUnread } = useUnreadNotificationsCount();
  const markRead = useMarkNotificationRead();
  const [processing, setProcessing] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);

  const notifications = data?.data ?? [];
  const unread = unreadData?.data?.count ?? notifications.filter((n) => n.status === "UNREAD").length;

  // Home shows this as a sub-screen (state, not a route); elsewhere it is a route.
  const goBack = onBack ?? (() => {
    if (segments[0] === "(tabs)") nav.goBack();
    else if (router.canGoBack()) router.back();
  });

  const refresh = useCallback(() => {
    refetch();
    refetchUnread();
  }, [refetch, refetchUnread]);

  const markAllRead = async () => {
    if (!unread || markingAll) return;
    setMarkingAll(true);
    try {
      await apiFetch("/notify/in-app/read-all", { method: "PUT" });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["notifications", "unread-count"] });
      toast.show({ title: t("activity.allRead"), tone: "success" });
    } catch (e) {
      toast.show({
        title: t("activity.actionFailed"),
        description: e instanceof Error ? e.message : undefined,
        tone: "danger",
      });
    } finally {
      setMarkingAll(false);
    }
  };

  const respondInvitation = async (notificationId: string, invitationId: string, accept: boolean) => {
    try {
      setProcessing(invitationId);
      await apiFetch(`/iqub/invitations/${invitationId}/${accept ? "accept" : "reject"}`, { method: "POST" });
      await apiFetch(`/notify/in-app/${notificationId}/action-taken`, { method: "PUT" });
      queryClient.invalidateQueries({ queryKey: ["iqub-groups"] });
      queryClient.invalidateQueries({ queryKey: ["iqub-invitations"] });
      refresh();
      toast.show({
        title: accept ? t("activity.invitationAccepted") : t("activity.invitationDeclined"),
        tone: "success",
      });
    } catch (e) {
      toast.show({
        title: t("activity.actionFailed"),
        description: e instanceof Error ? e.message : undefined,
        tone: "danger",
      });
    } finally {
      setProcessing(null);
    }
  };

  // Timeline centre: rail events (unread = current node), SwipeRow to
  // mark read, invitation accept/reject kept as event actions.
  const events = notifications.map((item) => {
    const isUnread = item.status === "UNREAD";
    const title = item.title || t("activity.notifications");
    const body =
      item.type === "agent.cash-in-otp-requested" || item.type === "agent.cash-out-otp-requested"
        ? item.message || `OTP: ${item.metadata?.otp_code ?? ""}`
        : item.message || "";
    const when = new Date(item.created_at);
    const invitationId =
      item.type === "iqub.invitation-created" && item.status !== "ACTION_TAKEN"
        ? (item.metadata?.invitation_id as string | undefined)
        : undefined;
    const actions = (
      <View style={{ gap: 10 }}>
        {invitationId ? (
          <View style={styles.actionRow}>
            <Pressable
              disabled={processing === invitationId}
              onPress={() => respondInvitation(item.id, invitationId, true)}
              accessibilityRole="button" accessibilityLabel={t("activity.accept")}
              style={[styles.acceptBtn, { backgroundColor: colors.ember, opacity: processing === invitationId ? 0.5 : 1 }]}
            >
              <Text style={[styles.acceptText, { color: colors.onEmber }]}>{t("activity.accept")}</Text>
            </Pressable>
            <Pressable
              disabled={processing === invitationId}
              onPress={() => respondInvitation(item.id, invitationId, false)}
              accessibilityRole="button" accessibilityLabel={t("activity.decline")}
              style={[styles.declineBtn, { borderColor: colors.border, backgroundColor: colors.surfaceSunken }]}
            >
              <Text style={[styles.declineText, { color: colors.text }]}>{t("activity.decline")}</Text>
            </Pressable>
          </View>
        ) : null}
        {isUnread ? (
          <SwipeRow
            accessibilityLabel={title}
            trailing={[{
              key: "read",
              label: t("activity.markRead"),
              tone: "azure",
              icon: (color) => (
                <HugeiconsIcon icon={CheckmarkCircle02Icon} size={20} color={color} strokeWidth={1.9} />
              ),
              onPress: () => markRead.mutate(item.id),
            }]}
          >
            <Pressable
              onPress={() => markRead.mutate(item.id)}
              accessibilityRole="button"
              accessibilityLabel={t("activity.markRead")}
              style={[styles.readStrip, { backgroundColor: colors.azureSoft, borderColor: colors.border }]}
            >
              <HugeiconsIcon icon={CheckmarkCircle02Icon} size={17} color={colors.azure} strokeWidth={1.9} />
              <Text style={[styles.readText, { color: colors.azure }]}>{t("activity.markRead")}</Text>
            </Pressable>
          </SwipeRow>
        ) : null}
      </View>
    );
    return {
      key: item.id,
      title,
      time: Number.isNaN(when.getTime()) ? "" : when.toLocaleString("en-US", {
        month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
      }),
      description: body || undefined,
      state: isUnread ? ("current" as const) : ("done" as const),
      children: invitationId || isUnread ? actions : undefined,
    };
  });

  return (
    <Screen refreshControl={
      <RefreshControl refreshing={isRefetching} onRefresh={refresh} tintColor={colors.azure} />
    }>
      <Header
        title={t("activity.notifications")}
        subtitle={unread > 0 ? t("activity.unread", { count: unread }) : t("activity.allRead")}
        onBack={goBack}
        right={unread > 0 ? (
          <Pressable onPress={markAllRead} disabled={markingAll} accessibilityRole="button"
            accessibilityLabel={t("activity.markAllRead")} hitSlop={8} style={{ padding: 6 }}>
            <Text style={{ color: colors.azure, fontWeight: "800", fontSize: 13.5 }}>
              {t("activity.markAllRead")}
            </Text>
          </Pressable>
        ) : undefined}
      />
      {isLoading ? (
        <EntriesSkeleton rows={4} />
      ) : isError ? (
        <EmptyState title={t("activity.errorTitle")} description={t("activity.errorText")}
          icon={<HugeiconsIcon icon={Notification01Icon} size={28} color={colors.azure} strokeWidth={1.7} />}
          action={{ label: t("common.retry"), onPress: refresh }} />
      ) : !notifications.length ? (
        <EmptyState title={t("activity.noNotificationsTitle")}
          description={t("activity.noNotificationsText")}
          icon={<HugeiconsIcon icon={Notification01Icon} size={28} color={colors.azure} strokeWidth={1.7} />} />
      ) : (
        <View style={{ gap: 10 }}>
          {unread === 0 ? (
            <View style={{ flexDirection: "row" }}>
              <StatusPill label={t("activity.allRead")} tone="success" />
            </View>
          ) : null}
          <Timeline playKey={notifications.length} events={events} />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  readStrip: {
    flexDirection: "row", alignItems: "center", gap: 8,
    borderWidth: 1, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 14,
  },
  readText: { fontSize: 13.5, fontWeight: "800" },
  actionRow: { flexDirection: "row", gap: 10, marginTop: 10 },
  acceptBtn: { flex: 1, borderRadius: 13, paddingVertical: 12, alignItems: "center" },
  acceptText: { fontSize: 14.5, fontWeight: "800" },
  declineBtn: { flex: 1, borderRadius: 13, paddingVertical: 12, alignItems: "center", borderWidth: 1 },
  declineText: { fontSize: 14.5, fontWeight: "700" },
});
