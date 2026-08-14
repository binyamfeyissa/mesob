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

function getMemberStatus(
  member: MemberRow,
  index: number,
  currentUserId: string
) {
  const isMe =
    member.user_id === currentUserId;

  const paid = isPaidState(
    member.cycle_state
  );

  if (paid) {
    return {
      label: "Contribution paid",
      color: "#059669",
      background: "#ECFDF5",
    };
  }

  if (isMe) {
    return {
      label: "Your contribution",
      color: "#173B8F",
      background: "#EEF4FF",
    };
  }

  if (index === 0) {
    return {
      label: "Next in line",
      color: "#C88700",
      background: "#FFF7E6",
    };
  }

  return {
    label: "Upcoming",
    color: "#64748B",
    background: "#F8FAFC",
  };
}

/* ========================================================================== */
/* Component                                                                  */
/* ========================================================================== */

export function IqubGroupDetail({
  group,
  currentUserId,
  onBack,
}: Props) {
  const [contributing, setContributing] =
    useState(false);

  const [
    inviteModalVisible,
    setInviteModalVisible,
  ] = useState(false);

  const [invitePhone, setInvitePhone] = useState("");
  const [newMemberPhone, setNewMemberPhone] = useState("");

  const { user } = useAuthStore();
  const queryClient = useQueryClient();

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

  const myPosition =
    members.find(
      (member) =>
        member.user_id === currentUserId || member.user_id === user?.userId
    )?.payout_order ?? 0;

  const paidMembers = sortedMembers.filter(
    (member) =>
      isPaidState(member.cycle_state)
  ).length;

  const remainingMembers = Math.max(
    0,
    cycleTotal - paidMembers
  );

  /* ------------------------------------------------------------------------ */
  /* Contribution                                                             */
  /* ------------------------------------------------------------------------ */

  async function handleContribute() {
    if (!group.cycle?.id) {
      Alert.alert(
        "No Active Cycle",
        "There is currently no open cycle to contribute to."
      );

      return;
    }

    setContributing(true);

    try {
      await apiFetch(
        `/iqub/groups/${group.group_id}/contribute`,
        {
          method: "POST",

          body: JSON.stringify({
            cycle_id: group.cycle.id,
            idempotency_key:
              generateCaptureKey(),
          }),
        }
      );

      queryClient.invalidateQueries({
        queryKey: ["iqub-groups"],
      });

      queryClient.invalidateQueries({
        queryKey: [
          "iqub-members",
          group.group_id,
        ],
      });

      Alert.alert(
        "Contribution Recorded",
        `Your contribution for Cycle ${group.cycle.number} has been recorded.`
      );
    } catch (e: any) {
      Alert.alert(
        "Contribution Failed",
        e?.message ||
        "We couldn't record your contribution."
      );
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
        `/iqub/groups/${group.group_id}/members/agent-remove`,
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
      Alert.alert("Failed to Remove Member", error?.message || "We couldn't remove the member.");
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
      {/* ================================================================== */}
      {/* Header                                                             */}
      {/* ================================================================== */}



      {/* ================================================================== */}
      {/* Content                                                            */}
      {/* ================================================================== */}

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={
          styles.scrollContent
        }
        refreshControl={
          <RefreshControl
            refreshing={membersFetching}
            onRefresh={refetchMembers}
            tintColor="#173B8F"
          />
        }
      >
        {/* ---------------------------------------------------------------- */}
        {/* Group Hero                                                       */}
        {/* ---------------------------------------------------------------- */}

        {/* ---------------------------------------------------------------- */}
        {/* Group Hero (Compact & Clean)                                    */}
        {/* ---------------------------------------------------------------- */}

        <View style={styles.heroCard}>
          <Image
            source={require("../../assets/images/mesob icon for light background.png")}
            style={styles.heroWatermark}
            resizeMode="contain"
          />

          <View style={styles.heroHeader}>
            <View style={styles.heroIdentity}>
              <View style={styles.heroIcon}>
                <HugeiconsIcon
                  icon={UserGroupIcon}
                  size={24}
                  color="#173B8F"
                />
              </View>

              <View style={styles.heroIdentityText}>
                <View style={styles.nameRow}>
                  <Text style={styles.heroName} numberOfLines={1}>
                    {group.name}
                  </Text>
                  {isLeader && (
                    <View style={styles.leaderBadge}>
                      <Text style={styles.leaderBadgeText}>Leader</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.heroMeta}>
                  {group.member_limit} Members • {formatFrequency(group.frequency)}
                </Text>
              </View>
            </View>

            <View style={styles.cycleBadge}>
              <Text style={styles.cycleBadgeLabel}>CYCLE</Text>
              <Text style={styles.cycleBadgeValue}>{cycle?.number ?? "—"}</Text>
            </View>
          </View>

          <View style={styles.heroMetricsGrid}>
            <View style={styles.heroMetricItem}>
              <Text style={styles.heroMetricLabel}>CONTRIBUTION</Text>
              <Text style={styles.heroMetricValue}>
                {formatETBFromMinor(group.cycle_minor)}
              </Text>
            </View>

            <View style={styles.heroMetricDivider} />

            <View style={styles.heroMetricItem}>
              <Text style={styles.heroMetricLabel}>CYCLE POOL</Text>
              <Text style={styles.heroMetricValue}>
                {formatETBFromMinor(group.cycle_minor * group.member_limit)}
              </Text>
            </View>

            {isMember && (
              <>
                <View style={styles.heroMetricDivider} />
                <View style={styles.heroMetricItem}>
                  <Text style={styles.heroMetricLabel}>YOUR POSITION</Text>
                  <Text style={styles.heroMetricValue}>
                    {myPosition > 0 ? `#${myPosition}` : "—"}
                  </Text>
                </View>
              </>
            )}
          </View>
        </View>

        {/* ---------------------------------------------------------------- */}
        {/* Agent Facilitator Control Hub                                    */}
        {/* ---------------------------------------------------------------- */}

        {isAgent && (
          <View style={styles.agentCard}>
            <View style={styles.agentCardHeaderRow}>
              <View style={styles.agentBadgeContainer}>
                <Text style={styles.agentBadgeText}>FACILITATOR HUB</Text>
              </View>
              <Text style={styles.agentSubHeader}>Group Management</Text>
            </View>

            <View style={styles.agentCompactMetricsRow}>
              <View style={styles.agentCompactMetric}>
                <Text style={styles.agentMetricLabel}>ENROLLED</Text>
                <Text style={styles.agentMetricValue}>
                  {members.length} / {group.member_limit}
                </Text>
              </View>

              <View style={styles.agentMetricDivider} />

              <View style={styles.agentCompactMetric}>
                <Text style={styles.agentMetricLabel}>COLLECTED</Text>
                <Text style={styles.agentMetricValue}>
                  {paidMembers} / {cycleTotal}
                </Text>
              </View>

              <View style={styles.agentMetricDivider} />

              <View style={styles.agentCompactMetric}>
                <Text style={styles.agentMetricLabel}>PROGRESS</Text>
                <Text style={styles.agentMetricValue}>
                  {Math.round(progressPercent)}%
                </Text>
              </View>
            </View>

            <View style={styles.agentActionRow}>
              <Pressable
                style={({ pressed }) => [
                  styles.agentPrimaryAction,
                  pressed && styles.actionPressed,
                ]}
                onPress={() => setInviteModalVisible(true)}
              >
                <HugeiconsIcon icon={Add01Icon} size={16} color="#FFFFFF" />
                <Text style={styles.agentPrimaryActionText}>Add Member</Text>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.agentSecondaryAction,
                  pressed && styles.actionPressed,
                ]}
                onPress={handleInviteLink}
              >
                <HugeiconsIcon icon={Share01Icon} size={16} color="#173B8F" />
                <Text style={styles.agentSecondaryActionText}>Share Code</Text>
              </Pressable>
            </View>
          </View>
        )}

        {isMember && (
          <View style={styles.nextCollectionCard}>
            <View
              style={styles.nextCollectionIcon}
            >
              <HugeiconsIcon
                icon={Calendar03Icon}
                size={20}
                color="#173B8F"
              />
            </View>

            <View
              style={styles.nextCollectionText}
            >
              <Text
                style={styles.nextCollectionLabel}
              >
                NEXT COLLECTION
              </Text>

              <Text
                style={styles.nextCollectionValue}
              >
                {formatDate(
                  cycle?.due_date
                )}
              </Text>
            </View>

            <View
              style={styles.nextPayoutBox}
            >
              <Text
                style={styles.nextPayoutLabel}
              >
                NEXT PAYOUT
              </Text>

              <Text
                style={styles.nextPayoutValue}
                numberOfLines={1}
              >
                {cycle?.next_payout_member ||
                  "Waiting"}
              </Text>
            </View>
          </View>
        )}

        {/* ---------------------------------------------------------------- */}
        {/* Payout order                                                     */}
        {/* ---------------------------------------------------------------- */}

        <View style={styles.sectionHeader}>
          <View>
            <Text
              style={styles.sectionTitle}
            >
              Payout Order
            </Text>

            <Text
              style={styles.sectionSubtitle}
            >
              See who's paid and who's next
            </Text>
          </View>

          <View
            style={styles.memberCountBadge}
          >
            <HugeiconsIcon
              icon={UserGroupIcon}
              size={14}
              color="#173B8F"
            />

            <Text
              style={styles.memberCountText}
            >
              {members.length}
            </Text>
          </View>
        </View>

        {/* ---------------------------------------------------------------- */}
        {/* Member list                                                      */}
        {/* ---------------------------------------------------------------- */}

        <View style={styles.membersCard}>
          {membersLoading ? (
            <View
              style={styles.loadingState}
            >
              <ActivityIndicator
                color="#173B8F"
              />

              <Text
                style={styles.loadingText}
              >
                Loading payout order...
              </Text>
            </View>
          ) : sortedMembers.length === 0 ? (
            <View
              style={styles.emptyState}
            >
              <View
                style={styles.emptyIcon}
              >
                <HugeiconsIcon
                  icon={UserGroupIcon}
                  size={26}
                  color="#64748B"
                />
              </View>

              <Text
                style={styles.emptyTitle}
              >
                No members yet
              </Text>

              <Text
                style={styles.emptyDescription}
              >
                Members will appear here once
                they join the group.
              </Text>
            </View>
          ) : (
            sortedMembers.map(
              (member, index) => {
                const isMe =
                  member.user_id ===
                  currentUserId;

                const paid =
                  isPaidState(
                    member.cycle_state
                  );

                const status =
                  getMemberStatus(
                    member,
                    index,
                    currentUserId
                  );

                return (
                  <View
                    key={
                      member.membership_id
                    }
                    style={[
                      styles.memberRow,

                      index ===
                      sortedMembers.length -
                      1 &&
                      styles.memberRowLast,

                      isMe &&
                      styles.memberRowMe,
                    ]}
                  >
                    {/* Position */}

                    <View
                      style={[
                        styles.positionCircle,

                        paid &&
                        styles.positionCirclePaid,

                        isMe &&
                        !paid &&
                        styles.positionCircleMe,
                      ]}
                    >
                      {paid ? (
                        <HugeiconsIcon
                          icon={
                            CheckmarkCircle02Icon
                          }
                          size={17}
                          color="#059669"
                        />
                      ) : (
                        <Text
                          style={[
                            styles.positionNumber,

                            isMe &&
                            styles.positionNumberMe,
                          ]}
                        >
                          {member.payout_order ||
                            index + 1}
                        </Text>
                      )}
                    </View>

                    {/* Avatar */}

                    <View
                      style={[
                        styles.avatar,

                        isMe &&
                        styles.avatarMe,
                      ]}
                    >
                      <HugeiconsIcon
                        icon={
                          UserGroupIcon
                        }
                        size={18}
                        color={
                          isMe
                            ? "#173B8F"
                            : "#94A3B8"
                        }
                      />
                    </View>

                    {/* Member info */}

                    <View
                      style={styles.memberInfo}
                    >
                      <View
                        style={styles.memberNameRow}
                      >
                        <Text
                          style={[
                            styles.memberName,

                            isMe &&
                            styles.memberNameMe,
                          ]}
                          numberOfLines={1}
                        >
                          {isMe
                            ? "You"
                            : `Member ${member.payout_order ||
                            index + 1
                            }`}
                        </Text>

                        {isMe && (
                          <View
                            style={
                              styles.youBadge
                            }
                          >
                            <Text
                              style={
                                styles.youBadgeText
                              }
                            >
                              YOU
                            </Text>
                          </View>
                        )}
                      </View>

                      <Text
                        style={[
                          styles.memberStatus,
                          {
                            color:
                              status.color,
                          },
                        ]}
                      >
                        {status.label}
                      </Text>
                    </View>

                    {/* Amount & Actions */}

                    <View
                      style={
                        styles.memberRight
                      }
                    >
                      <Text
                        style={
                          styles.memberAmount
                        }
                      >
                        {formatETBFromMinor(
                          group.cycle_minor
                        )}
                      </Text>

                      <View style={styles.memberRightActions}>
                        <View
                          style={[
                            styles.statusDot,
                            {
                              backgroundColor:
                                status.color,
                            },
                          ]}
                        />
                        {isLeader && isAgent && !isMe && (
                          <Pressable
                            style={styles.removeBtn}
                            onPress={() => handleRemoveMember(member.user_id, `Member ${member.payout_order || index + 1}`)}
                          >
                            <Text style={styles.removeBtnText}>Remove</Text>
                          </Pressable>
                        )}
                      </View>
                    </View>
                  </View>
                );
              }
            )
          )}
        </View>



        <View style={styles.bottomSpace} />
      </ScrollView>

      {/* ================================================================== */}
      {/* Fixed contribution bar                                            */}
      {/* ================================================================== */}

      {isMember && (
        <View style={styles.bottomBar}>
          <Pressable
            style={({ pressed }) => [
              styles.contributeButton,

              !hasCycle &&
              styles.contributeButtonDisabled,

              contributing &&
              styles.contributeButtonDisabled,

              pressed &&
              hasCycle &&
              !contributing &&
              styles.actionPressed,
            ]}
            onPress={handleContribute}
            disabled={
              contributing || !hasCycle
            }
          >
            {contributing ? (
              <ActivityIndicator
                color="#FFFFFF"
                size="small"
              />
            ) : (
              <>
                <View
                  style={
                    styles.contributeIcon
                  }
                >
                  <HugeiconsIcon
                    icon={LockPasswordIcon}
                    size={18}
                    color="#FFFFFF"
                  />
                </View>

                <View
                  style={
                    styles.contributeTextWrap
                  }
                >
                  <Text
                    style={
                      styles.contributeTitle
                    }
                  >
                    {hasCycle
                      ? "Contribute Now"
                      : "Cycle Not Started"}
                  </Text>

                  <Text
                    style={
                      styles.contributeSubtitle
                    }
                  >
                    {hasCycle
                      ? `${formatETBFromMinor(
                        group.cycle_minor
                      )} • Secure with PIN`
                      : "You'll be able to contribute when it opens"}
                  </Text>
                </View>

                {hasCycle && (
                  <HugeiconsIcon
                    icon={ArrowRight01Icon}
                    size={20}
                    color="#FFFFFF"
                  />
                )}
              </>
            )}
          </Pressable>
        </View>
      )}

      {/* ================================================================== */}
      {/* Add member modal                                                   */}
      {/* ================================================================== */}

      <Modal
        visible={inviteModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() =>
          setInviteModalVisible(false)
        }
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={
            Platform.OS === "ios"
              ? "padding"
              : "height"
          }
        >
          <Pressable
            style={styles.modalBackdrop}
            onPress={() =>
              !inviteMutation.isPending &&
              setInviteModalVisible(false)
            }
          />

          <View
            style={styles.modalContent}
          >
            {/* Handle */}

            <View
              style={styles.modalHandle}
            />

            {/* Header */}

            <View
              style={styles.modalHeader}
            >
              <View
                style={styles.modalIcon}
              >
                <HugeiconsIcon
                  icon={UserGroupIcon}
                  size={22}
                  color="#173B8F"
                />
              </View>

              <View
                style={
                  styles.modalHeaderText
                }
              >
                <Text
                  style={styles.modalTitle}
                >
                  Add a Member
                </Text>

                <Text
                  style={
                    styles.modalSubtitle
                  }
                >
                  Invite someone to join this
                  Iqub group.
                </Text>
              </View>
            </View>

            {/* Input */}

            <PhoneInput
              label="PHONE NUMBER"
              value={invitePhone}
              onChangeText={setInvitePhone}
              autoFocus
            />

            <Text
              style={styles.inputHint}
            >
              The member will receive an
              invitation notification.
            </Text>

            {/* Actions */}

            <View
              style={styles.modalActions}
            >
              <Pressable
                style={({ pressed }) => [
                  styles.modalCancelButton,
                  pressed &&
                  styles.actionPressed,
                ]}
                onPress={() =>
                  setInviteModalVisible(
                    false
                  )
                }
                disabled={
                  inviteMutation.isPending
                }
              >
                <Text
                  style={
                    styles.modalCancelText
                  }
                >
                  Cancel
                </Text>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.modalInviteButton,

                  inviteMutation.isPending &&
                  styles.modalInviteDisabled,

                  pressed &&
                  !inviteMutation.isPending &&
                  styles.actionPressed,
                ]}
                onPress={handleInvitePhone}
                disabled={
                  inviteMutation.isPending
                }
              >
                {inviteMutation.isPending ? (
                  <ActivityIndicator
                    color="#FFFFFF"
                    size="small"
                  />
                ) : (
                  <>
                    <HugeiconsIcon
                      icon={SentIcon}
                      size={17}
                      color="#FFFFFF"
                    />

                    <Text
                      style={
                        styles.modalInviteText
                      }
                    >
                      Send Invitation
                    </Text>
                  </>
                )}
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

/* ========================================================================== */
/* Styles                                                                     */
/* ========================================================================== */

const styles = StyleSheet.create({
  /* ------------------------------------------------------------------------ */
  /* Screen                                                                   */
  /* ------------------------------------------------------------------------ */

  screen: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },

  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 95,
  },

  /* ------------------------------------------------------------------------ */
  /* Header                                                                   */
  /* ------------------------------------------------------------------------ */

  header: {
    minHeight: 70,
    paddingHorizontal: 20,
    paddingVertical: 11,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  headerButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#F7F8FA",
    alignItems: "center",
    justifyContent: "center",
  },

  headerTitleWrap: {
    flex: 1,
    alignItems: "center",
    paddingHorizontal: 12,
  },

  headerEyebrow: {
    fontSize: 8,
    fontWeight: "800",
    letterSpacing: 1.1,
    color: "#94A3B8",
    marginBottom: 2,
  },

  headerTitle: {
    maxWidth: 230,
    fontSize: 16,
    fontWeight: "800",
    color: "#111827",
    textAlign: "center",
  },

  /* ------------------------------------------------------------------------ */
  /* Hero                                                                     */
  /* ------------------------------------------------------------------------ */

  heroCard: {
    position: "relative",
    overflow: "hidden",
    backgroundColor: "#F4F7FF",
    borderRadius: 27,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E7EEFC",
    marginBottom: 14,
  },

  heroWatermark: {
    position: "absolute",
    right: -45,
    bottom: -45,
    width: 175,
    height: 175,
    opacity: 0.20,
    zIndex: 0,
    pointerEvents: "none",
  },

  heroHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    zIndex: 1,
  },

  heroMetricsGrid: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 12,
    marginTop: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    justifyContent: "space-between",
  },

  heroMetricItem: {
    flex: 1,
    alignItems: "center",
  },

  heroMetricLabel: {
    fontSize: 8,
    fontWeight: "800",
    letterSpacing: 0.5,
    color: "#64748B",
    marginBottom: 2,
  },

  heroMetricValue: {
    fontSize: 13,
    fontWeight: "800",
    color: "#0F172A",
  },

  heroMetricDivider: {
    width: 1,
    height: 24,
    backgroundColor: "#E2E8F0",
  },

  heroIdentity: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingRight: 8,
  },

  heroIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#FFFFFF",
    borderWidth: 4,
    borderColor: "#E7EEFF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 11,
  },

  heroIdentityText: {
    flex: 1,
  },

  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
  },

  heroName: {
    fontSize: 18,
    lineHeight: 22,
    fontWeight: "800",
    color: "#111827",
    flexShrink: 1,
  },

  leaderBadge: {
    backgroundColor: "#173B8F",
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 7,
  },

  leaderBadgeText: {
    fontSize: 8,
    fontWeight: "800",
    color: "#FFFFFF",
  },

  heroMeta: {
    fontSize: 10,
    color: "#64748B",
    marginTop: 5,
  },

  cycleBadge: {
    minWidth: 43,
    paddingHorizontal: 7,
    paddingVertical: 6,
    borderRadius: 11,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
  },

  cycleBadgeLabel: {
    fontSize: 7,
    fontWeight: "800",
    color: "#94A3B8",
    letterSpacing: 0.6,
  },

  cycleBadgeValue: {
    fontSize: 14,
    fontWeight: "800",
    color: "#173B8F",
    marginTop: 1,
  },

  /* ------------------------------------------------------------------------ */
  /* Pool                                                                     */
  /* ------------------------------------------------------------------------ */

  poolCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 19,
    marginTop: 15,
    padding: 14,
  },

  poolTopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },

  poolEyebrow: {
    fontSize: 8,
    fontWeight: "800",
    letterSpacing: 0.8,
    color: "#94A3B8",
  },

  contributionAmount: {
    fontSize: 27,
    lineHeight: 32,
    fontWeight: "800",
    color: "#111827",
    marginTop: 3,
  },

  contributionCaption: {
    fontSize: 9,
    color: "#94A3B8",
    marginTop: 1,
  },

  poolIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: "#EEF4FF",
    alignItems: "center",
    justifyContent: "center",
  },

  poolDivider: {
    height: 1,
    backgroundColor: "#F1F5F9",
    marginVertical: 11,
  },

  poolBottomRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  poolLabel: {
    fontSize: 9,
    color: "#94A3B8",
  },

  poolValue: {
    fontSize: 13,
    fontWeight: "800",
    color: "#1E293B",
    marginTop: 2,
  },

  positionBox: {
    alignItems: "flex-end",
  },

  positionLabel: {
    fontSize: 8,
    fontWeight: "800",
    color: "#94A3B8",
    letterSpacing: 0.5,
  },

  positionValue: {
    fontSize: 14,
    fontWeight: "900",
    color: "#173B8F",
    marginTop: 2,
  },

  /* ------------------------------------------------------------------------ */
  /* Progress                                                                */
  /* ------------------------------------------------------------------------ */

  progressCard: {
    marginTop: 11,
  },

  progressHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  progressTitle: {
    fontSize: 11,
    fontWeight: "700",
    color: "#334155",
  },

  progressSubtitle: {
    fontSize: 8,
    color: "#94A3B8",
    marginTop: 3,
  },

  progressPercent: {
    fontSize: 14,
    fontWeight: "900",
    color: "#173B8F",
  },

  progressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: "#E3E9F3",
    overflow: "hidden",
    marginTop: 9,
  },

  progressFill: {
    height: "100%",
    borderRadius: 4,
    backgroundColor: "#173B8F",
  },

  progressBottom: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 5,
  },

  progressBottomText: {
    fontSize: 8,
    color: "#94A3B8",
  },

  /* ------------------------------------------------------------------------ */
  /* Next collection                                                         */
  /* ------------------------------------------------------------------------ */

  nextCollectionCard: {
    minHeight: 70,
    borderRadius: 18,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E8EDF3",
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 21,
  },

  nextCollectionIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: "#EEF4FF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },

  nextCollectionText: {
    flex: 1,
  },

  nextCollectionLabel: {
    fontSize: 8,
    fontWeight: "800",
    color: "#94A3B8",
    letterSpacing: 0.5,
  },

  nextCollectionValue: {
    fontSize: 12,
    fontWeight: "800",
    color: "#1E293B",
    marginTop: 3,
  },

  nextPayoutBox: {
    alignItems: "flex-end",
    maxWidth: 100,
  },

  nextPayoutLabel: {
    fontSize: 7,
    fontWeight: "800",
    color: "#94A3B8",
    letterSpacing: 0.4,
  },

  nextPayoutValue: {
    fontSize: 10,
    fontWeight: "700",
    color: "#173B8F",
    marginTop: 4,
  },

  /* ------------------------------------------------------------------------ */
  /* Sections                                                                 */
  /* ------------------------------------------------------------------------ */

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },

  sectionTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: "#1E293B",
  },

  sectionSubtitle: {
    fontSize: 9,
    color: "#94A3B8",
    marginTop: 3,
  },

  memberCountBadge: {
    height: 29,
    minWidth: 39,
    paddingHorizontal: 8,
    borderRadius: 10,
    backgroundColor: "#EEF4FF",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },

  memberCountText: {
    fontSize: 9,
    fontWeight: "800",
    color: "#173B8F",
  },

  /* ------------------------------------------------------------------------ */
  /* Members                                                                  */
  /* ------------------------------------------------------------------------ */

  membersCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 21,
    borderWidth: 1,
    borderColor: "#E8EDF3",
    paddingHorizontal: 13,
    overflow: "hidden",
  },

  memberRow: {
    minHeight: 76,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },

  memberRowLast: {
    borderBottomWidth: 0,
  },

  memberRowMe: {
    backgroundColor: "#F8FAFF",
  },

  positionCircle: {
    width: 31,
    height: 31,
    borderRadius: 16,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
  },

  positionCirclePaid: {
    backgroundColor: "#E8F8F0",
  },

  positionCircleMe: {
    backgroundColor: "#173B8F",
  },

  positionNumber: {
    fontSize: 10,
    fontWeight: "800",
    color: "#64748B",
  },

  positionNumberMe: {
    color: "#FFFFFF",
  },

  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 9,
  },

  avatarMe: {
    backgroundColor: "#E8F0FF",
  },

  memberInfo: {
    flex: 1,
    minWidth: 0,
  },

  memberNameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },

  memberName: {
    fontSize: 12,
    fontWeight: "700",
    color: "#1E293B",
    flexShrink: 1,
  },

  memberNameMe: {
    color: "#173B8F",
  },

  youBadge: {
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 5,
    backgroundColor: "#EAF1FF",
  },

  youBadgeText: {
    fontSize: 6,
    fontWeight: "900",
    color: "#173B8F",
  },

  memberStatus: {
    fontSize: 8,
    marginTop: 4,
  },

  memberRight: {
    alignItems: "flex-end",
    marginLeft: 8,
  },

  memberAmount: {
    fontSize: 10,
    fontWeight: "700",
    color: "#334155",
  },

  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },

  memberRightActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 4,
  },

  removeBtn: {
    backgroundColor: "#FEE2E2",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },

  removeBtnText: {
    color: "#DC2626",
    fontSize: 10,
    fontWeight: "600",
  },

  /* ------------------------------------------------------------------------ */
  /* Loading / empty                                                         */
  /* ------------------------------------------------------------------------ */

  loadingState: {
    minHeight: 150,
    alignItems: "center",
    justifyContent: "center",
  },

  loadingText: {
    fontSize: 10,
    color: "#94A3B8",
    marginTop: 9,
  },

  emptyState: {
    minHeight: 190,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 25,
  },

  emptyIcon: {
    width: 58,
    height: 58,
    borderRadius: 19,
    backgroundColor: "#EEF4FF",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },

  emptyTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#1E293B",
  },

  emptyDescription: {
    fontSize: 9,
    lineHeight: 15,
    color: "#64748B",
    textAlign: "center",
    marginTop: 5,
  },

  /* ------------------------------------------------------------------------ */
  /* Group actions                                                            */
  /* ------------------------------------------------------------------------ */

  groupActions: {
    marginTop: 21,
  },

  groupActionsTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: "#334155",
    marginBottom: 9,
  },

  actionGrid: {
    gap: 8,
  },

  secondaryAction: {
    minHeight: 63,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: "#E8EDF3",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
  },

  secondaryActionIcon: {
    width: 39,
    height: 39,
    borderRadius: 13,
    backgroundColor: "#EEF4FF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },

  secondaryActionIconDark: {
    backgroundColor: "#F1F5F9",
  },

  secondaryActionTextWrap: {
    flex: 1,
  },

  secondaryActionTitle: {
    fontSize: 11,
    fontWeight: "700",
    color: "#1E293B",
  },

  secondaryActionSubtitle: {
    fontSize: 8,
    color: "#94A3B8",
    marginTop: 3,
  },

  actionPressed: {
    opacity: 0.75,
    transform: [{ scale: 0.985 }],
  },

  bottomSpace: {
    height: 20,
  },

  /* ------------------------------------------------------------------------ */
  /* Fixed bottom bar                                                        */
  /* ------------------------------------------------------------------------ */

  bottomBar: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: Platform.OS === "ios" ? 16 : 12,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    shadowColor: "#0F172A",
    shadowOffset: {
      width: 0,
      height: 6,
    },
    shadowOpacity: 0.14,
    shadowRadius: 16,
    elevation: 8,
    padding: 4,
  },

  contributeButton: {
    minHeight: 58,
    borderRadius: 17,
    backgroundColor: "#173B8F",
    paddingHorizontal: 15,
    flexDirection: "row",
    alignItems: "center",
  },

  contributeButtonDisabled: {
    backgroundColor: "#94A3B8",
  },

  contributeIcon: {
    width: 35,
    height: 35,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.14)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },

  contributeTextWrap: {
    flex: 1,
  },

  contributeTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: "#FFFFFF",
  },

  contributeSubtitle: {
    fontSize: 8,
    color: "rgba(255,255,255,0.75)",
    marginTop: 3,
  },

  /* ------------------------------------------------------------------------ */
  /* Modal                                                                    */
  /* ------------------------------------------------------------------------ */

  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
  },

  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(15,23,42,0.48)",
  },

  modalContent: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 27,
    borderTopRightRadius: 27,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: Platform.OS === "ios" ? 34 : 22,
  },

  modalHandle: {
    alignSelf: "center",
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#CBD5E1",
    marginBottom: 19,
  },

  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 21,
  },

  modalIcon: {
    width: 47,
    height: 47,
    borderRadius: 15,
    backgroundColor: "#EEF4FF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 11,
  },

  modalHeaderText: {
    flex: 1,
  },

  modalTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: "#1E293B",
  },

  modalSubtitle: {
    fontSize: 9,
    lineHeight: 14,
    color: "#64748B",
    marginTop: 3,
  },

  inputLabel: {
    fontSize: 8,
    fontWeight: "800",
    letterSpacing: 0.7,
    color: "#94A3B8",
    marginBottom: 7,
  },

  input: {
    height: 52,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#DDE4EC",
    backgroundColor: "#F8FAFC",
    paddingHorizontal: 14,
    fontSize: 14,
    color: "#111827",
  },

  inputHint: {
    fontSize: 8,
    lineHeight: 13,
    color: "#94A3B8",
    marginTop: 7,
  },

  modalActions: {
    flexDirection: "row",
    gap: 9,
    marginTop: 20,
  },

  modalCancelButton: {
    flex: 0.8,
    height: 48,
    borderRadius: 14,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },

  modalCancelText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#475569",
  },

  modalInviteButton: {
    flex: 1.4,
    height: 48,
    borderRadius: 14,
    backgroundColor: "#173B8F",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },

  modalInviteDisabled: {
    opacity: 0.65,
  },

  modalInviteText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#FFFFFF",
  },

  agentCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    padding: 12,
    marginBottom: 14,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 5,
    elevation: 2,
  },

  agentCardHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },

  agentBadgeContainer: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: "#EFF6FF",
    borderWidth: 1,
    borderColor: "#DBEAFE",
  },

  agentBadgeText: {
    fontSize: 8,
    fontWeight: "800",
    letterSpacing: 0.7,
    color: "#173B8F",
  },

  agentSubHeader: {
    fontSize: 11,
    fontWeight: "700",
    color: "#64748B",
  },

  agentCompactMetricsRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8FAFC",
    borderRadius: 12,
    paddingVertical: 9,
    paddingHorizontal: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#F1F5F9",
    justifyContent: "space-between",
  },

  agentCompactMetric: {
    flex: 1,
    alignItems: "center",
  },

  agentMetricLabel: {
    fontSize: 8,
    fontWeight: "800",
    letterSpacing: 0.5,
    color: "#64748B",
    marginBottom: 2,
  },

  agentMetricValue: {
    fontSize: 13,
    fontWeight: "800",
    color: "#0F172A",
  },

  agentMetricDivider: {
    width: 1,
    height: 20,
    backgroundColor: "#E2E8F0",
  },

  agentActionRow: {
    flexDirection: "row",
    gap: 8,
  },

  agentPrimaryAction: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    backgroundColor: "#173B8F",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },

  agentPrimaryActionText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#FFFFFF",
  },

  agentSecondaryAction: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    backgroundColor: "#F1F5F9",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },

  agentSecondaryActionText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#173B8F",
  },
});