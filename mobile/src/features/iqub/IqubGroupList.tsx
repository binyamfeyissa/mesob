import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import type { IqubGroupData } from "./IqubGroupDetail";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "../../api/client";
import { colors, spacing, shadow } from "../../theme/tokens";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { UserGroupIcon, Coins01Icon } from "@hugeicons/core-free-icons";
import { useAuthStore } from "../../lib/authStore";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { IqubGroupCard } from "./IqubGroupCard";

export interface IqubGroup {
  group_id: string;
  name: string;
  cycle_minor: number;
  frequency: string;
  member_limit: number;
  cycle: { id: string; number: number; paid: number; total: number; next_payout_member: string; due_date: string };
}

async function fetchGroups(): Promise<{ data: IqubGroup[] }> {
  return apiFetch("/iqub/groups");
}

export function IqubGroupList({ onSelect, onCreate, onJoin }: { onSelect?: (group: IqubGroupData) => void, onCreate?: () => void, onJoin?: () => void }) {
  const router = useRouter();
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  const { data: invitesData } = useQuery({
    queryKey: ["iqub-invitations"],
    queryFn: () => apiFetch<{ data: any[] }>("/iqub/invitations"),
  });
  const invitations = invitesData?.data ?? [];

  const respondMutation = useMutation({
    mutationFn: async ({ id, accept }: { id: string; accept: boolean }) => {
      await apiFetch(`/iqub/invitations/${id}/respond`, {
        method: "POST",
        body: JSON.stringify({ accept }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["iqub-invitations"] });
      queryClient.invalidateQueries({ queryKey: ["iqub-groups"] });
    },
  });

  const { data, isLoading } = useQuery({
    queryKey: ["iqub-groups"],
    queryFn: () => apiFetch<{ data: IqubGroupData[] }>("/iqub/groups"),
  });

  const groups = data?.data ?? [];

  return (
    <View style={styles.container}>
      {invitations.length > 0 && (
        <View style={styles.invitesContainer}>
          <Text style={styles.sectionTitle}>Pending Invitations</Text>
          {invitations.map((inv: any) => (
            <View key={inv.invitation_id} style={styles.inviteCard}>
              <View style={styles.inviteInfo}>
                <Text style={styles.inviteTitle}>Group Invitation</Text>
                <Text style={styles.inviteDesc}>You've been invited to join a group.</Text>
              </View>
              <View style={styles.inviteActions}>
                <TouchableOpacity
                  style={[styles.inviteBtn, styles.inviteBtnReject]}
                  onPress={() => respondMutation.mutate({ id: inv.invitation_id, accept: false })}
                  disabled={respondMutation.isPending}
                >
                  <Text style={styles.inviteBtnRejectText}>Decline</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.inviteBtn, styles.inviteBtnAccept]}
                  onPress={() => respondMutation.mutate({ id: inv.invitation_id, accept: true })}
                  disabled={respondMutation.isPending}
                >
                  <Text style={styles.inviteBtnAcceptText}>Accept</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </View>
      )}

      <View style={styles.listHeaderRow}>
        <Text style={[styles.sectionTitle, { marginBottom: 0 }]}>Your active savings groups</Text>
        {onJoin && (
          <TouchableOpacity onPress={onJoin} style={styles.joinBtn}>
            <Text style={styles.joinBtnText}>+ Join Code</Text>
          </TouchableOpacity>
        )}
      </View>

      {isLoading ? (
        <ActivityIndicator color="#1B4FDE" style={{ marginTop: 24 }} />
      ) : (
        <View style={styles.listContent}>
          {groups.length === 0 ? (
            <Text style={styles.emptyText}>You haven't joined any groups yet.</Text>
          ) : (
            groups.map((item: any, index: number) => {
              const isLeader = item.leader_id === user?.userId || item.role === "LEADER" || item.is_leader;
              return (
                <IqubGroupCard
                  key={item.group_id}
                  item={item}
                  index={index}
                  isLeader={isLeader}
                  onPress={() => onSelect ? onSelect(item) : router.push(`/(tabs)/community/iqub/${item.group_id}`)}
                />
              );
            })
          )}
        </View>
      )}

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  sectionTitle: {
    fontSize: 15,
    color: "#6B7280",
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  listHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingRight: 20,
    marginBottom: 16,
  },
  joinBtn: {
    backgroundColor: "#F3F4F6",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  joinBtnText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#374151",
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 100,
  },
  emptyText: {
    textAlign: "center",
    color: "#6B7280",
    marginTop: 20,
  },
  invitesContainer: {
    marginBottom: 24,
  },
  inviteCard: {
    backgroundColor: "#FDF5E6",
    marginHorizontal: 20,
    marginBottom: 12,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#FDE68A",
  },
  inviteInfo: {
    marginBottom: 12,
  },
  inviteTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#D97706",
    marginBottom: 4,
  },
  inviteDesc: {
    fontSize: 13,
    color: "#92400E",
  },
  inviteActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 12,
  },
  inviteBtn: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  inviteBtnReject: {
    backgroundColor: "#FEF3C7",
  },
  inviteBtnRejectText: {
    color: "#D97706",
    fontWeight: "600",
    fontSize: 13,
  },
  inviteBtnAccept: {
    backgroundColor: "#D97706",
  },
  inviteBtnAcceptText: {
    color: "#FFFFFF",
    fontWeight: "600",
    fontSize: 13,
  },
});
