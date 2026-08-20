import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { apiFetch } from "../../api/client";
import { useAuthStore } from "../../lib/authStore";
import { generateCaptureKey } from "../../sync/idempotency";
import { PhoneInput, toFullMsisdn } from "../../components/PhoneInput";

import { HugeiconsIcon } from "@hugeicons/react-native";
import { PinPromptModal } from "../../components/PinPromptModal";
import { WinModal } from "./WinModal";

import {
  Add01Icon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  Calendar03Icon,
  CheckmarkCircle02Icon,
  Coins01Icon,
  Delete01Icon,
  LockPasswordIcon,
  Notification01Icon,
  SentIcon,
  Share01Icon,
  SparklesIcon,
  Target02Icon,
  Tick01Icon,
  UserGroupIcon,
  Wallet02Icon,
} from "@hugeicons/core-free-icons";

/* -------------------------------------------------------------------------- */
/* Types                                                                      */
/* -------------------------------------------------------------------------- */

export interface IqubGroupData {
  group_id: string;
  name: string;
  cycle_minor: number;
  frequency: string;
  member_limit: number;
  leader_id?: string;
  status?: string;
  rotation_number: number;

  cycle?: {
    id: string;
    number: number;
    paid: number;
    total: number;
    next_payout_member: string;
    due_date: string;
  };
}

interface MemberRow {
  membership_id: string;
  user_id: string;
  payout_order: number;
  cycle_state: string;
  debt_minor: number;
}

interface Props {
  group: IqubGroupData;
  currentUserId: string;
  onBack: () => void;
}

/* ========================================================================== */
/* Helpers                                                                    */
/* ========================================================================== */

function formatETBFromMinor(minor: number): string {
  const amount = Number(minor || 0) / 100;

  return `ETB ${amount.toLocaleString("en-US", {
    maximumFractionDigits: 0,
  })}`;
}

function formatFrequency(value: string): string {
  if (!value) return "Regular";

  return (
    value.charAt(0).toUpperCase() +
    value.slice(1).toLowerCase()
  );
}

function formatDate(value?: string): string {
  if (!value) return "Waiting to start";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function isPaidState(state: string): boolean {
  return (
    state === "PAID" ||
    state === "RECEIVED"
  );
}

/* ========================================================================== */
/* Component                                                                  */
/* ========================================================================== */

export function IqubGroupDetail({
  group: initialGroup,
  currentUserId,
  onBack,
}: Props) {
  const [contributing, setContributing] =
    useState(false);

  const [refreshing, setRefreshing] = useState(false);
  const [winModalDismissed, setWinModalDismissed] = useState(false);

  const [
    inviteModalVisible,
    setInviteModalVisible,
  ] = useState(false);

  const [invitePhone, setInvitePhone] = useState("");

  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  // Fetch live group data
  const { data: liveGroupData, refetch: refetchGroup, isRefetching: isGroupRefetching } = useQuery({
    queryKey: ["iqub-group", initialGroup.group_id],
    queryFn: () => apiFetch<{ data: any }>(`/iqub/groups/${initialGroup.group_id}`),
    initialData: { data: initialGroup } as any,
  });

  const group = liveGroupData?.data || initialGroup;

  const isLeader =
    group.leader_id === currentUserId || group.leader_id === user?.userId;

  const isAgent = user?.role === "AGENT";

  /* ------------------------------------------------------------------------ */
  /* Members                                                                  */
  /* ------------------------------------------------------------------------ */

  const {
    data: membersData,
    isLoading: membersLoading,
    isFetching: membersFetching,
    refetch: refetchMembers,
  } = useQuery({
    queryKey: [
      "iqub-members",
      group.group_id,
    ],

    queryFn: () =>
      apiFetch<{ data: MemberRow[] }>(
        `/iqub/groups/${group.group_id}/members`
      ),
  });

  const members = membersData?.data ?? [];

  const sortedMembers = useMemo(() => {
    return [...members].sort(
      (a, b) =>
        a.payout_order - b.payout_order
    );
  }, [members]);

  /* ------------------------------------------------------------------------ */
  /* Cycle                                                                    */
  /* ------------------------------------------------------------------------ */

  const cycle = group.cycle;

  const hasCycle = Boolean(cycle?.id);

  const cyclePaid = cycle?.paid ?? 0;

  const cycleTotal =
    cycle?.total ?? group.member_limit;

  const progressPercent =
    cycleTotal > 0
      ? Math.min(
        100,
        Math.max(
          0,
          (cyclePaid / cycleTotal) * 100
        )
      )
      : 0;

  const isMember = members.some(
    (member) => member.user_id === currentUserId || member.user_id === user?.userId
  );

  const myMember = members.find(
    (member) =>
      member.user_id === currentUserId || member.user_id === user?.userId
  );

  const myCycleState = myMember?.cycle_state;
  const myDebtMinor = myMember?.debt_minor || 0;

  const hasPaidCurrentCycle = myCycleState ? isPaidState(myCycleState) : false;

  const paidMembers = sortedMembers.filter(
    (member) =>
      isPaidState(member.cycle_state)
  ).length;

  const [showWinModal, setShowWinModal] = useState(false);

  const isCurrentWinner = hasCycle ? cycle?.next_payout_member === (currentUserId || user?.userId) : group.last_payout_member === (currentUserId || user?.userId);
  const roundNumber = hasCycle ? ((cycle.number - 1) % group.member_limit) + 1 : group.rotation_number > 0 ? ((group.rotation_number - 1) % group.member_limit) + 1 : 1;

  useEffect(() => {
    async function checkWinStatus() {
      if (isCurrentWinner && (!hasCycle || progressPercent === 100)) {
        const cycleNum = hasCycle ? cycle?.number : group.rotation_number;
        const key = `iqub-win-${group.group_id}-${group.rotation_number}-${cycleNum}`;
        const dismissed = await AsyncStorage.getItem(key);
        if (dismissed !== "true") {
          setShowWinModal(true);
        }
      }
    }
    checkWinStatus();
  }, [isCurrentWinner, progressPercent, group.group_id, group.rotation_number, cycle?.number, hasCycle]);

  const handleCloseWinModal = async () => {
    setShowWinModal(false);
    const key = `iqub-win-${group.group_id}-${group.rotation_number}-${cycle?.number}`;
    await AsyncStorage.setItem(key, "true");
  };

  const startMutation = useMutation({
    mutationFn: async () => {
      await apiFetch(`/iqub/groups/${group.group_id}/start`, { method: "POST" });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["iqub-group", group.group_id] });
      queryClient.invalidateQueries({ queryKey: ["iqub-groups"] });
    },
    onError: (error: any) => {
      Alert.alert("Failed to start group", error.message || "Unknown error");
    },
  });

  const cancelMutation = useMutation({
    mutationFn: async () => {
      await apiFetch(`/iqub/groups/${group.group_id}/cancel`, { method: "POST" });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["iqub-groups"] });
      onBack();
    },
    onError: (error: any) => {
      Alert.alert("Failed to cancel group", error.message || "Unknown error");
    },
  });

  const restartMutation = useMutation({
    mutationFn: async () => {
      await apiFetch(`/iqub/groups/${group.group_id}/restart`, { method: "POST" });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["iqub-groups"] });
      // Go back to the community screen since this group is now a historical record 
      // and a new group was created.
      onBack();
    },
    onError: (error: any) => {
      Alert.alert("Failed to restart group", error.message || "Unknown error");
    },
  });

  function handleRestartGroup() {
    Alert.alert(
      "Restart Iqub Group?",
      "This will start a brand new rotation for this group. All current members will be billed again. Members with unpaid debt will have it carried over. Are you sure you want to proceed?",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Restart", style: "destructive", onPress: () => restartMutation.mutate() },
      ]
    );
  }

  const [pinModalVisible, setPinModalVisible] = useState(false);

  /* ------------------------------------------------------------------------ */
  /* Contribution                                                             */
  /* ------------------------------------------------------------------------ */

  function handleContribute() {
    if (!group.cycle?.id) {
      Alert.alert(
        "No Active Cycle",
        "There is currently no open cycle to contribute to."
      );
      return;
    }
    setPinModalVisible(true);
  }

  async function executeContribution() {
    setPinModalVisible(false);
    setContributing(true);

    try {
      await apiFetch(
        `/iqub/groups/${group.group_id}/contribute`,
        {
          method: "POST",
          body: JSON.stringify({
            cycle_id: group.cycle!.id,
            idempotency_key: generateCaptureKey(),
          }),
        }
      );

      queryClient.invalidateQueries({ queryKey: ["iqub-group", group.group_id] });
      queryClient.invalidateQueries({ queryKey: ["iqub-groups"] });
      queryClient.invalidateQueries({ queryKey: ["iqub-members", group.group_id] });
      queryClient.invalidateQueries({ queryKey: ["balance"] });
      queryClient.invalidateQueries({ queryKey: ["entries"] });

      Alert.alert(
        "Contribution Recorded",
        `Your contribution for Cycle ${group.cycle!.number} has been recorded.`
      );
    } catch (e: any) {
      Alert.alert("Contribution Failed", e?.message || "We couldn't record your contribution.");
    } finally {
      setContributing(false);
    }
  }

  /* ------------------------------------------------------------------------ */
  /* Invite link                                                              */
  /* ------------------------------------------------------------------------ */

  async function handleInviteLink() {
    try {
      const response = await apiFetch<{
        data: {
          join_code: string;
        };
      }>(
        `/iqub/groups/${group.group_id}`
      );

      const code =
        response.data?.join_code;

      if (!code) {
        Alert.alert(
          "Unable to Create Link",
          "We couldn't retrieve the group's join code."
        );

        return;
      }

      await Share.share({
        message:
          `Join my Iqub Group!\n\n` +
          `Link: mesob-user://iqub/join?id=${group.group_id}&code=${code}\n\n` +
          `Or enter manually:\n` +
          `Group ID: ${group.group_id}\n` +
          `Join Code: ${code}`,
      });
    } catch (e: any) {
      Alert.alert(
        "Unable to Share",
        e?.message ||
        "We couldn't retrieve the group's join code."
      );
    }
  }

  function handleAddInvitePress() {
    if (!isLeader && !isAgent) {
      Alert.alert(
        "Permission Denied",
        "Only the group leader or an agent can add members."
      );
      return;
    }

    if (group.status === "ACTIVE") {
      Alert.alert(
        "Group is Active",
        "You cannot add members or share invite codes for an active group."
      );
      return;
    }

    Alert.alert(
      "Add / Invite Member",
      "How would you like to invite a new member?",
      [
        {
          text: "Invite by Phone",
          onPress: () => setInviteModalVisible(true),
        },
        {
          text: "Share Link/Code",
          onPress: handleInviteLink,
        },
        {
          text: "Cancel",
          style: "cancel",
        },
      ]
    );
  }

  /* ------------------------------------------------------------------------ */
  /* Invite mutation                                                          */
  /* ------------------------------------------------------------------------ */

  const inviteMutation = useMutation({
    mutationFn: async (
      phone: string
    ) => {
      await apiFetch(
        `/iqub/groups/${group.group_id}/invitations`,
        {
          method: "POST",

          body: JSON.stringify({
            phone_number: phone,
          }),
        }
      );
    },

    onSuccess: () => {
      Alert.alert(
        "Invitation Sent",
        "The member has been invited to join this group."
      );

      setInviteModalVisible(false);
      setInvitePhone("");
    },

    onError: (error: any) => {
      Alert.alert(
        "Invitation Failed",
        error?.message ||
        "We couldn't send the invitation."
      );
    },
  });

  function handleInvitePhone() {
    const fullMsisdn = toFullMsisdn(invitePhone);

    if (!fullMsisdn || fullMsisdn.length < 13) {
      Alert.alert(
        "Phone Number Required",
        "Please enter a valid 9-digit Ethiopian phone number."
      );

      return;
    }

    inviteMutation.mutate(fullMsisdn);
  }

  /* ------------------------------------------------------------------------ */
  /* Remove Member mutation                                                   */
  /* ------------------------------------------------------------------------ */

  const removeMutation = useMutation({
    mutationFn: async (userIdToRemove: string) => {
      await apiFetch(
        `/iqub/groups/${group.group_id}/members/remove`,
        {
          method: "DELETE",
          body: JSON.stringify({
            user_id: userIdToRemove,
          }),
        }
      );
    },
    onSuccess: () => {
      Alert.alert("Member Removed", "The member has been removed from the group.");
      refetchMembers();
    },
    onError: (error: any) => {
      if (error?.message?.includes("HAS_DEBT")) {
        Alert.alert(
          "Cannot Remove Member",
          "This member cannot be removed because they owe unpaid debt to the pool. They must settle their debt first."
        );
      } else {
        Alert.alert("Failed to Remove Member", error?.message || "We couldn't remove the member.");
      }
    },
  });

  function handleRemoveMember(memberUserId: string, memberName: string) {
    Alert.alert(
      "Remove Member",
      `Are you sure you want to remove ${memberName}?`,
      [
        { text: "Cancel", style: "cancel" },
        { text: "Remove", style: "destructive", onPress: () => removeMutation.mutate(memberUserId) },
      ]
    );
  }

  /* ======================================================================== */
  /* Render                                                                   */
  /* ======================================================================== */

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Pressable onPress={onBack} style={styles.headerButton}>
          <HugeiconsIcon icon={ArrowLeft01Icon} size={24} color="#111827" />
        </Pressable>
        
        <View style={styles.headerTitleWrap}>
          <View style={styles.headerTitleRow}>
            <View style={styles.headerAvatar}>
              <HugeiconsIcon icon={UserGroupIcon} size={18} color="#173B8F" />
            </View>
            <Text style={styles.headerTitle} numberOfLines={1}>{group.name}</Text>
            {isLeader && (
              <View style={styles.leaderBadge}>
                <Text style={styles.leaderBadgeText}>Leader</Text>
              </View>
            )}
          </View>
          <Text style={styles.headerSubtitle}>
            {group.member_limit} members • {formatFrequency(group.frequency)}
          </Text>
        </View>

        <Pressable style={styles.headerButton}>
          <HugeiconsIcon icon={Notification01Icon} size={24} color="#111827" />
        </Pressable>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await Promise.all([
                refetchGroup(),
                refetchMembers(),
              ]);
              setRefreshing(false);
            }}
            tintColor="#173B8F"
          />
        }
      >
        {group.status === "CANCELLED" && (
          <View style={{ backgroundColor: "#FEF2F2", padding: 12, borderRadius: 12, marginBottom: 16, borderWidth: 1, borderColor: "#FEE2E2", flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View style={{ backgroundColor: "#FEE2E2", padding: 8, borderRadius: 8 }}>
              <HugeiconsIcon icon={Delete01Icon} size={20} color="#DC2626" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 14, fontWeight: "600", color: "#991B1B" }}>Group Disbanded</Text>
              <Text style={{ fontSize: 13, color: "#B91C1C", marginTop: 2 }}>
                This group has been cancelled by the leader.
              </Text>
            </View>
          </View>
        )}

        {myDebtMinor > 0 && (
          <View style={{ backgroundColor: "#FEF2F2", padding: 12, borderRadius: 12, marginBottom: 16, borderWidth: 1, borderColor: "#FEE2E2", flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View style={{ backgroundColor: "#FEE2E2", padding: 8, borderRadius: 8 }}>
              <HugeiconsIcon icon={Notification01Icon} size={20} color="#DC2626" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 14, fontWeight: "600", color: "#991B1B" }}>Outstanding Debt</Text>
              <Text style={{ fontSize: 13, color: "#B91C1C", marginTop: 2 }}>
                You owe {formatETBFromMinor(myDebtMinor)}. You must settle your debt to stay in good standing.
              </Text>
            </View>
          </View>
        )}

        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <View>
              <Text style={styles.heroBalanceLabel}>Group balance</Text>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
                <Text style={[styles.heroBalanceValue, { fontSize: 18, fontWeight: "500", color: "rgba(255,255,255,0.9)" }]}>ETB</Text>
                <Text style={styles.heroBalanceValue}>
                  {formatETBFromMinor(group.cycle_minor * cyclePaid).replace('ETB ', '')}
                </Text>
              </View>
            </View>

            <View style={styles.heroGoalBadge}>
              <HugeiconsIcon icon={Target02Icon} size={14} color="#FFFFFF" />
              <View style={styles.heroGoalTextWrap}>
                <Text style={styles.heroGoalLabel}>Goal</Text>
                <Text style={styles.heroGoalValue}>
                  {formatETBFromMinor(group.cycle_minor * group.member_limit)}
                </Text>
                <Text style={{ fontSize: 10, color: "rgba(255,255,255,0.7)", marginTop: 2 }}>
                  *1% platform fee applies
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.progressArea}>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${progressPercent}%` }]} />
            </View>
            <View style={styles.progressLabels}>
              <Text style={styles.progressLabelText}>{paidMembers} of {group.member_limit} members paid</Text>
              <Text style={styles.progressLabelText}>{Math.round(progressPercent)}%</Text>
            </View>
            {hasCycle && progressPercent < 100 && new Date(cycle!.due_date).getTime() < Date.now() + 86400000 && (
              <View style={{ backgroundColor: "rgba(220, 38, 38, 0.2)", padding: 6, borderRadius: 6, marginTop: 8 }}>
                <Text style={{ color: "#FCA5A5", fontSize: 12, textAlign: "center" }}>
                  Deficit Warning: Pool is short. Payout will be reduced unless all members pay.
                </Text>
              </View>
            )}
          </View>

          <View style={styles.heroWhiteCard}>
            <View style={styles.heroWhiteCardItem}>
              <View style={styles.heroWhiteCardIcon}>
                <HugeiconsIcon icon={Calendar03Icon} size={20} color="#64748B" />
              </View>
              <View style={styles.heroWhiteCardTextWrap}>
                <Text style={styles.heroWhiteCardLabel} numberOfLines={1}>Next collection</Text>
                <Text style={styles.heroWhiteCardValue} numberOfLines={1} adjustsFontSizeToFit>{formatDate(cycle?.due_date)}</Text>
              </View>
            </View>

            <View style={styles.heroWhiteCardDivider} />

            <Pressable 
              style={({ pressed }) => [styles.heroWhiteCardItem, pressed && styles.actionPressed]} 
              onPress={handleAddInvitePress}
            >
              <View style={styles.heroWhiteCardIconLight}>
                <HugeiconsIcon icon={Add01Icon} size={20} color="#173B8F" />
              </View>
              <View style={styles.heroWhiteCardTextWrap}>
                <Text style={styles.heroWhiteCardLabel} numberOfLines={1}>Add / Invite</Text>
                <Text style={styles.heroWhiteCardValueRegular} numberOfLines={1} adjustsFontSizeToFit>Manage group</Text>
              </View>
              <HugeiconsIcon icon={ArrowRight01Icon} size={16} color="#94A3B8" />
            </Pressable>
          </View>
        </View>

        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>Payout order</Text>
            <Text style={styles.sectionSubtitle}>Who gets the payout and when</Text>
          </View>
        </View>

        <View style={styles.membersList}>
          {membersLoading ? (
            <View style={styles.loadingState}>
              <ActivityIndicator color="#173B8F" />
              <Text style={styles.loadingText}>Loading payout order...</Text>
            </View>
          ) : sortedMembers.length === 0 ? (
            <View style={styles.emptyState}>
              <View style={styles.emptyIcon}>
                <HugeiconsIcon icon={UserGroupIcon} size={26} color="#64748B" />
              </View>
              <Text style={styles.emptyTitle}>No members yet</Text>
              <Text style={styles.emptyDescription}>Members will appear here once they join the group.</Text>
            </View>
          ) : (
            (() => {
              const myIndex = sortedMembers.findIndex(m => m.user_id === currentUserId || m.user_id === user?.userId);
              return sortedMembers.map((member, index) => {
                const isMe = member.user_id === currentUserId || member.user_id === user?.userId;
                const paid = isPaidState(member.cycle_state);
                const isAfterMe = !isMe && myIndex !== -1 && index === myIndex + 1;

                return (
                  <View key={member.membership_id} style={[styles.memberRow, isMe && styles.memberRowMe]}>
                    <View style={[styles.positionCircle, isMe ? styles.positionCircleMe : null, paid && styles.positionCirclePaid]}>
                      <Text style={[styles.positionNumber, isMe ? styles.positionNumberMe : null, paid && styles.positionNumberPaid]}>
                        {member.payout_order || index + 1}
                      </Text>
                    </View>

                    <View style={[styles.avatar, isMe && styles.avatarMe]}>
                      <HugeiconsIcon icon={UserGroupIcon} size={18} color={isMe ? "#173B8F" : "#94A3B8"} />
                    </View>

                    <View style={styles.memberInfo}>
                      <View style={styles.memberNameRow}>
                        <Text style={[styles.memberName, isMe && styles.memberNameMe]} numberOfLines={1}>
                          {isMe ? "You" : `Member ${member.payout_order || index + 1}`}
                        </Text>
                      </View>
                      <Text style={styles.memberStatusText}>
                        {isMe ? "Your payout position" : isAfterMe ? "After you" : "Upcoming"}
                      </Text>
                    </View>

                  <View style={styles.memberRight}>
                    <Text style={styles.memberAmount}>{formatETBFromMinor(group.cycle_minor)}</Text>
                    {isLeader && !isMe && group.status !== "ACTIVE" && (
                      <Pressable
                        style={styles.removeBtn}
                        onPress={() => handleRemoveMember(member.user_id, `Member ${member.payout_order || index + 1}`)}
                      >
                        <Text style={styles.removeBtnText}>Remove</Text>
                      </Pressable>
                    )}
                  </View>
                </View>
              );
            })
            })()
          )}
        </View>

        <View style={styles.bottomSpace} />
      </ScrollView>

      {isMember && (group.status === "COMPLETE" || group.status === "COMPLETED") ? (
        <View style={styles.bottomBar}>
          <Pressable
            style={({ pressed }) => [
              styles.contributeButton,
              (!isLeader) ? styles.contributeButtonDisabled : null,
              restartMutation.isPending && styles.contributeButtonDisabled,
              pressed && isLeader && !restartMutation.isPending && styles.actionPressed,
            ]}
            onPress={isLeader ? handleRestartGroup : undefined}
            disabled={restartMutation.isPending || !isLeader}
          >
            {restartMutation.isPending ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <>
                <View style={styles.contributeIcon}>
                  <HugeiconsIcon icon={SparklesIcon} size={20} color="#FFFFFF" />
                </View>
                <View style={styles.contributeTextWrap}>
                  <Text style={styles.contributeTitle}>
                    {isLeader ? "Restart Iqub" : "Group Completed"}
                  </Text>
                  <Text style={styles.contributeSubtitle}>
                    {isLeader ? "Start a new cycle with these members" : "All cycles have finished"}
                  </Text>
                </View>
                {isLeader && <HugeiconsIcon icon={ArrowRight01Icon} size={20} color="#FFFFFF" />}
              </>
            )}
          </Pressable>
        </View>
      ) : isMember ? (
        <View style={styles.bottomBar}>
          {!hasCycle && isLeader && (
            <Pressable
              style={({ pressed }) => [
                styles.contributeButton,
                { backgroundColor: "#FFF0F0", marginBottom: 12 },
                cancelMutation.isPending && styles.contributeButtonDisabled,
                pressed && !cancelMutation.isPending && styles.actionPressed,
              ]}
              onPress={() => {
                Alert.alert(
                  "Cancel Group",
                  "Are you sure you want to cancel this group? This action cannot be undone.",
                  [
                    { text: "No", style: "cancel" },
                    { text: "Yes, Cancel", style: "destructive", onPress: () => cancelMutation.mutate() }
                  ]
                );
              }}
              disabled={cancelMutation.isPending || startMutation.isPending || contributing}
            >
              {cancelMutation.isPending ? (
                <ActivityIndicator color="#DC2626" size="small" />
              ) : (
                <>
                  <View style={[styles.contributeIcon, { backgroundColor: "#FEE2E2" }]}>
                    <HugeiconsIcon icon={Delete01Icon} size={20} color="#DC2626" />
                  </View>
                  <View style={styles.contributeTextWrap}>
                    <Text style={[styles.contributeTitle, { color: "#DC2626" }]}>
                      Cancel Group
                    </Text>
                    <Text style={[styles.contributeSubtitle, { color: "#EF4444" }]}>
                      Disband group permanently
                    </Text>
                  </View>
                </>
              )}
            </Pressable>
          )}

          <Pressable
            style={({ pressed }) => [
              styles.contributeButton,
              ((!hasCycle && !isLeader) || hasPaidCurrentCycle) ? styles.contributeButtonDisabled : null,
              contributing && styles.contributeButtonDisabled,
              pressed && (hasCycle || isLeader) && !contributing && !hasPaidCurrentCycle && styles.actionPressed,
            ]}
            onPress={!hasCycle && isLeader ? () => startMutation.mutate() : handleContribute}
            disabled={contributing || startMutation.isPending || (!hasCycle && !isLeader) || hasPaidCurrentCycle}
          >
            {contributing || startMutation.isPending ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <>
                <View style={styles.contributeIcon}>
                  <HugeiconsIcon icon={!hasCycle && isLeader ? SparklesIcon : hasPaidCurrentCycle ? Tick01Icon : LockPasswordIcon} size={20} color="#FFFFFF" />
                </View>
                <View style={styles.contributeTextWrap}>
                  <Text style={styles.contributeTitle}>
                    {!hasCycle && isLeader
                      ? `Start Cycle ${group.rotation_number}`
                      : hasPaidCurrentCycle
                      ? "Paid for this cycle"
                      : "Contribute Now"}
                  </Text>
                  <Text style={styles.contributeSubtitle}>
                    {!hasCycle && isLeader
                      ? "Begin the first cycle"
                      : hasPaidCurrentCycle
                      ? "You're all set"
                      : `${formatETBFromMinor(myDebtMinor > 0 ? myDebtMinor : group.cycle_minor)}${myDebtMinor > 0 ? " (Includes Debt)" : ""} • Secure with PIN`}
                  </Text>
                </View>
                {!hasPaidCurrentCycle && <HugeiconsIcon icon={ArrowRight01Icon} size={20} color="#FFFFFF" />}
              </>
            )}
          </Pressable>
        </View>
      ) : null}

      {/* ================================================================== */}
      {/* Add member modal                                                   */}
      {/* ================================================================== */}

      <Modal
        visible={inviteModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setInviteModalVisible(false)}
      >
        <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === "ios" ? "padding" : "height"}>
          <Pressable style={styles.modalBackdrop} onPress={() => !inviteMutation.isPending && setInviteModalVisible(false)} />
          <View style={styles.modalContent}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <View style={styles.modalIcon}>
                <HugeiconsIcon icon={UserGroupIcon} size={22} color="#173B8F" />
              </View>
              <View style={styles.modalHeaderText}>
                <Text style={styles.modalTitle}>Add a Member</Text>
                <Text style={styles.modalSubtitle}>Invite someone to join this Iqub group.</Text>
              </View>
            </View>
            <PhoneInput label="PHONE NUMBER" value={invitePhone} onChangeText={setInvitePhone} autoFocus />
            <Text style={styles.inputHint}>The member will receive an invitation notification.</Text>
            <View style={styles.modalActions}>
              <Pressable
                style={({ pressed }) => [styles.modalCancelButton, pressed && styles.actionPressed]}
                onPress={() => setInviteModalVisible(false)}
                disabled={inviteMutation.isPending}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [
                  styles.modalInviteButton,
                  inviteMutation.isPending && styles.modalInviteDisabled,
                  pressed && !inviteMutation.isPending && styles.actionPressed,
                ]}
                onPress={handleInvitePhone}
                disabled={inviteMutation.isPending}
              >
                {inviteMutation.isPending ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <>
                    <HugeiconsIcon icon={SentIcon} size={17} color="#FFFFFF" />
                    <Text style={styles.modalInviteText}>Send Invitation</Text>
                  </>
                )}
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <WinModal
        visible={showWinModal}
        onClose={handleCloseWinModal}
        amountMinor={group.cycle_minor * group.member_limit}
        cycleNumber={group.rotation_number}
        rotationNumber={roundNumber}
      />

      <PinPromptModal
        visible={pinModalVisible}
        onClose={() => setPinModalVisible(false)}
        onSuccess={executeContribution}
        title="Confirm Contribution"
        subtitle={`Enter PIN to secure your contribution of ${formatETBFromMinor(myDebtMinor > 0 ? myDebtMinor : group.cycle_minor)}`}
      />
    </View>
  );
}

/* ========================================================================== */
/* Styles                                                                     */
/* ========================================================================== */

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#FFFFFF" },
  scrollContent: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 110 },
  
  header: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FFFFFF",
  },
  headerButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
  },
  headerTitleWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  headerAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#EEF4FF",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1E293B",
  },
  leaderBadge: {
    backgroundColor: "#E0E7FF",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  leaderBadgeText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#173B8F",
  },
  headerSubtitle: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 2,
  },

  heroCard: {
    backgroundColor: "#173B8F",
    borderRadius: 20,
    paddingTop: 24,
    paddingHorizontal: 20,
    paddingBottom: 0, 
    marginBottom: 24,
    overflow: "hidden",
  },
  heroTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  heroBalanceLabel: {
    fontSize: 13,
    fontWeight: "500",
    color: "rgba(255,255,255,0.9)",
    marginBottom: 6,
  },
  heroBalanceValue: {
    fontSize: 32,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  heroGoalBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.2)",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 24,
    gap: 8,
    marginTop: 8,
  },
  heroGoalTextWrap: {
    justifyContent: "center",
  },
  heroGoalLabel: {
    fontSize: 10,
    fontWeight: "500",
    color: "rgba(255,255,255,0.9)",
  },
  heroGoalValue: {
    fontSize: 11,
    fontWeight: "700",
    color: "#FFFFFF",
  },

  progressArea: {
    marginTop: 20,
    marginBottom: 20,
  },
  progressTrack: {
    height: 6,
    backgroundColor: "rgba(255,255,255,0.3)",
    borderRadius: 3,
    overflow: "hidden",
    marginBottom: 10,
  },
  progressFill: {
    height: "100%",
    backgroundColor: "#4ade80", // Using a nice bright green/cyan for the progress fill to pop on blue, or just white
  },
  progressLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  progressLabelText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#FFFFFF",
  },

  heroWhiteCard: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 16,
    paddingHorizontal: 12,
    marginHorizontal: -2, 
  },
  heroWhiteCardItem: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
  },
  heroWhiteCardDivider: {
    width: 1,
    height: 40,
    backgroundColor: "#F1F5F9",
    marginHorizontal: 12,
  },
  heroWhiteCardIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  heroWhiteCardIconLight: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#EEF4FF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  heroWhiteCardTextWrap: {
    flex: 1,
  },
  heroWhiteCardLabel: {
    fontSize: 12,
    fontWeight: "500",
    color: "#64748B",
    marginBottom: 2,
  },
  heroWhiteCardValue: {
    fontSize: 15,
    fontWeight: "700",
    color: "#173B8F",
  },
  heroWhiteCardValueRegular: {
    fontSize: 13,
    fontWeight: "500",
    color: "#475569",
  },

  sectionHeader: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0F172A",
  },
  sectionSubtitle: {
    fontSize: 14,
    color: "#64748B",
    marginTop: 4,
  },

  membersList: {
    gap: 12,
  },
  memberRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#F1F5F9",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.02,
    shadowRadius: 8,
    elevation: 1,
  },
  memberRowMe: {
    backgroundColor: "#F8FAFC",
  },
  positionCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#64748B",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  positionCircleMe: {
    backgroundColor: "#173B8F",
  },
  positionCirclePaid: {
    backgroundColor: "#173B8F", 
  },
  positionNumber: {
    fontSize: 14,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  positionNumberMe: {
    color: "#FFFFFF",
  },
  positionNumberPaid: {
    color: "#FFFFFF",
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  avatarMe: {
    backgroundColor: "#EEF4FF",
  },
  memberInfo: {
    flex: 1,
  },
  memberNameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  memberName: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
  },
  memberNameMe: {
    color: "#0F172A",
  },
  nextBadge: {
    backgroundColor: "#EEF4FF",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  nextBadgeText: {
    fontSize: 10,
    fontWeight: "600",
    color: "#173B8F",
  },
  memberStatusText: {
    fontSize: 13,
    color: "#64748B",
    marginTop: 2,
  },
  memberRight: {
    alignItems: "flex-end",
  },
  memberAmount: {
    fontSize: 15,
    fontWeight: "700",
    color: "#173B8F",
  },

  agentActionRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 24,
  },
  agentPrimaryAction: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    backgroundColor: "#173B8F",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  agentPrimaryActionText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  agentSecondaryAction: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    backgroundColor: "#F1F5F9",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  agentSecondaryActionText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#173B8F",
  },

  bottomSpace: { height: 20 },

  bottomBar: {
    position: "absolute",
    left: 20,
    right: 20,
    bottom: Platform.OS === "ios" ? 24 : 16,
  },
  contributeButton: {
    height: 64,
    borderRadius: 16,
    backgroundColor: "#173B8F",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    shadowColor: "#173B8F",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 4,
  },
  contributeButtonDisabled: {
    backgroundColor: "#94A3B8",
    shadowOpacity: 0,
    elevation: 0,
  },
  contributeIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16,
  },
  contributeTextWrap: {
    flex: 1,
  },
  contributeTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFFFFF",
    marginBottom: 2,
  },
  contributeSubtitle: {
    fontSize: 12,
    color: "rgba(255,255,255,0.8)",
  },
  actionPressed: { opacity: 0.8 },

  /* Loading & empty states */
  loadingState: { padding: 40, alignItems: "center" },
  loadingText: { marginTop: 12, fontSize: 14, color: "#64748B" },
  emptyState: { padding: 40, alignItems: "center" },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: "#F1F5F9", alignItems: "center", justifyContent: "center", marginBottom: 16 },
  emptyTitle: { fontSize: 16, fontWeight: "600", color: "#1E293B", marginBottom: 8 },
  emptyDescription: { fontSize: 14, color: "#64748B", textAlign: "center" },
  removeBtn: { marginTop: 4, backgroundColor: "#FEE2E2", paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  removeBtnText: { color: "#DC2626", fontSize: 11, fontWeight: "600" },

  /* Modal */
  modalOverlay: { flex: 1, justifyContent: "flex-end" },
  modalBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(15,23,42,0.5)" },
  modalContent: { backgroundColor: "#FFFFFF", borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: Platform.OS === "ios" ? 40 : 24 },
  modalHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: "#E2E8F0", alignSelf: "center", marginBottom: 24 },
  modalHeader: { flexDirection: "row", alignItems: "center", marginBottom: 24 },
  modalIcon: { width: 48, height: 48, borderRadius: 16, backgroundColor: "#EEF4FF", alignItems: "center", justifyContent: "center", marginRight: 16 },
  modalHeaderText: { flex: 1 },
  modalTitle: { fontSize: 18, fontWeight: "700", color: "#1E293B", marginBottom: 4 },
  modalSubtitle: { fontSize: 14, color: "#64748B" },
  inputHint: { fontSize: 12, color: "#64748B", marginTop: 8 },
  modalActions: { flexDirection: "row", gap: 12, marginTop: 24 },
  modalCancelButton: { flex: 1, height: 48, borderRadius: 12, backgroundColor: "#F1F5F9", alignItems: "center", justifyContent: "center" },
  modalCancelText: { fontSize: 15, fontWeight: "600", color: "#475569" },
  modalInviteButton: { flex: 2, height: 48, borderRadius: 12, backgroundColor: "#173B8F", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  modalInviteDisabled: { opacity: 0.5 },
  modalInviteText: { fontSize: 15, fontWeight: "600", color: "#FFFFFF" }
});
