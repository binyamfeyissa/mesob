import React, { useState, useCallback } from "react";
import { View, Text, FlatList, TouchableOpacity, ActivityIndicator, StyleSheet, Alert, Pressable, RefreshControl } from "react-native";
import { useSafeAreaInsets, SafeAreaView } from "react-native-safe-area-context";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";
import { useNotifications, useUnreadNotificationsCount, useMarkNotificationRead, Notification } from "../../api/notification";
import { apiFetch } from "../../api/client";
import { PrimaryButton } from "../../components/PrimaryButton";
import { GlassCard } from "../../components/GlassCard";
import { useQueryClient } from "@tanstack/react-query";
import { useNav } from "../../../apps/user/src/navigation/NavContext";

export function NotificationsScreen() {
  const { data: notificationsData, isLoading, isFetching, refetch } = useNotifications();
  const { refetch: refetchUnread } = useUnreadNotificationsCount();
  const notifications = notificationsData?.data || [];
  const markRead = useMarkNotificationRead();
  const queryClient = useQueryClient();
  const [processing, setProcessing] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const insets = useSafeAreaInsets();

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([refetch(), refetchUnread()]);
    } catch (err) {
    } finally {
      setRefreshing(false);
    }
  }, [refetch, refetchUnread]);

  let goBack = () => {};
  try {
    const nav = useNav();
    if (nav?.goBack) goBack = nav.goBack;
  } catch (e) {
    try {
      const { useRouter } = require("expo-router");
      const router = useRouter();
      goBack = () => router.back();
    } catch (err) {}
  }

  const handleRespondInvitation = async (notificationId: string, invitationId: string, accept: boolean) => {
    try {
      setProcessing(invitationId);
      await apiFetch(`/iqub/invitations/${invitationId}/${accept ? "accept" : "reject"}`, {
        method: "POST",
      });
      await apiFetch(`/notify/in-app/${notificationId}/action-taken`, { method: "PUT" });
      queryClient.invalidateQueries({ queryKey: ["iqub-groups"] });
      queryClient.invalidateQueries({ queryKey: ["iqub-invitations"] });
      refetch();
      refetchUnread();
      Alert.alert("Success", `Invitation ${accept ? "accepted" : "declined"}.`);
    } catch (err: any) {
      Alert.alert("Error", err.message);
    } finally {
      setProcessing(null);
    }
  };

  const renderItem = ({ item }: { item: Notification }) => {
    const isUnread = item.status === "UNREAD";
    const date = new Date(item.created_at).toLocaleString();

    let title = item.title || "New Notification";
    let body = item.message || "";
    let actions = null;

    if (item.type === "iqub.invitation-created") {
      const invId = item.metadata?.invitation_id;
      if (invId && item.status !== "ACTION_TAKEN") {
        actions = (
          <View style={styles.actionRow}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <PrimaryButton 
                label={processing === invId ? "Processing..." : "Accept"} 
                onPress={() => handleRespondInvitation(item.id, invId, true)} 
                disabled={processing === invId}
              />
            </View>
            <TouchableOpacity 
              style={styles.declineButton}
              onPress={() => handleRespondInvitation(item.id, invId, false)}
              disabled={processing === invId}
            >
              <Text style={styles.declineText}>Decline</Text>
            </TouchableOpacity>
          </View>
        );
      }
    } else if (item.type === "agent.cash-in-otp-requested" || item.type === "agent.cash-out-otp-requested") {
      title = item.title || "Transaction OTP";
      body = item.message || `Your OTP code is: ${item.metadata?.otp_code}`;
    }

    return (
      <TouchableOpacity 
        activeOpacity={0.8}
        onPress={() => {
          if (isUnread) markRead.mutate(item.id);
        }}
      >
        <GlassCard style={[styles.card, isUnread && styles.unreadCard]}>
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            {isUnread && <View style={styles.dot} />}
          </View>
          <Text style={styles.body}>{body}</Text>
          <Text style={styles.date}>{date}</Text>
          {actions}
        </GlassCard>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={[styles.topHeader, { paddingTop: insets.top > 0 ? 0 : 16 }]}>
        <Pressable
          style={({ pressed }) => [styles.backBtn, pressed && styles.actionPressed]}
          onPress={goBack}
          hitSlop={8}
        >
          <HugeiconsIcon icon={ArrowLeft01Icon} size={22} color="#111827" />
        </Pressable>
        <View style={styles.headerTitleWrap}>
          <Text style={styles.headerTitle}>Notifications</Text>
        </View>
        <View style={styles.backBtnPlaceholder} />
      </View>

      <View style={styles.container}>
        {isLoading && !notifications.length ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color="#111827" />
          </View>
        ) : (
          <FlatList
            data={notifications}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            contentContainerStyle={[
              styles.list,
              !notifications.length && styles.emptyListContainer,
            ]}
            refreshControl={
              <RefreshControl
                refreshing={refreshing || (isFetching && !isLoading)}
                onRefresh={handleRefresh}
                tintColor="#111827"
                colors={["#111827"]}
              />
            }
            ListEmptyComponent={<Text style={styles.empty}>No notifications</Text>}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#F9FAFB",
  },
  topHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  backBtn: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: "rgba(0,0,0,0.05)",
  },
  actionPressed: {
    opacity: 0.7,
  },
  headerTitleWrap: {
    flex: 1,
    alignItems: "center",
  },
  headerTitle: {
    color: "#111827",
    fontSize: 18,
    fontWeight: "bold",
  },
  backBtnPlaceholder: {
    width: 40,
  },
  container: {
    flex: 1,
    backgroundColor: "#F9FAFB",
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F9FAFB",
  },
  list: {
    padding: 16,
  },
  emptyListContainer: {
    flexGrow: 1,
  },
  empty: {
    color: "#6B7280",
    textAlign: "center",
    marginTop: 32,
  },
  card: {
    padding: 16,
    marginBottom: 12,
    opacity: 0.8,
  },
  unreadCard: {
    opacity: 1,
    borderColor: "rgba(0,0,0,0.1)",
    borderWidth: 1,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  title: {
    color: "#111827",
    fontSize: 16,
    fontWeight: "bold",
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#4CAF50",
  },
  body: {
    color: "#4B5563",
    fontSize: 14,
    marginBottom: 8,
  },
  date: {
    color: "#666",
    fontSize: 12,
  },
  actionRow: {
    flexDirection: "row",
    marginTop: 12,
  },
  declineButton: {
    flex: 1,
    marginLeft: 8,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255,100,100,0.5)",
  },
  declineText: {
    color: "#ff6666",
    fontWeight: "600",
  },
});
