import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  Image,
  Share,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { apiFetch } from "../../api/client";
import { generateCaptureKey } from "../../sync/idempotency";
import { HugeiconsIcon } from "@hugeicons/react-native";
import {
  UserGroupIcon,
  LockPasswordIcon,
  SentIcon,
  Notification03Icon,
  Tick02Icon,
} from "@hugeicons/core-free-icons";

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

export function IqubGroupDetail({ group, currentUserId, onBack }: Props) {
  const [contributing, setContributing] = useState(false);
  const [inviteModalVisible, setInviteModalVisible] = useState(false);
  const [invitePhone, setInvitePhone] = useState("");
  const queryClient = useQueryClient();

  const { data: membersData, isLoading: membersLoading } = useQuery({
    queryKey: ["iqub-members", group.group_id],
    queryFn: () =>
      apiFetch<{ data: MemberRow[] }>(`/iqub/groups/${group.group_id}/members`),
  });
  const members = membersData?.data ?? [];
  const sortedMembers = [...members].sort((a, b) => a.payout_order - b.payout_order);

  const hasCycle = !!group.cycle?.id;
  const cyclePaid = group.cycle?.paid ?? 0;
  const cycleTotal = group.cycle?.total ?? group.member_limit;
  const progressPercent = cycleTotal > 0 ? (cyclePaid / cycleTotal) * 100 : 0;
  const isLeader = group.leader_id === currentUserId;

  const myPosition = members.find((m) => m.user_id === currentUserId)?.payout_order ?? 0;

  async function handleContribute() {
    if (!group.cycle?.id) {
      Alert.alert("No Active Cycle", "There is no open cycle to contribute to.");
      return;
    }
    setContributing(true);
    try {
      await apiFetch(`/iqub/groups/${group.group_id}/contribute`, {
        method: "POST",
        body: JSON.stringify({
          cycle_id: group.cycle.id,
          idempotency_key: generateCaptureKey(),
        }),
      });
      queryClient.invalidateQueries({ queryKey: ["iqub-groups"] });
      queryClient.invalidateQueries({ queryKey: ["iqub-members", group.group_id] });
      Alert.alert("Contributed!", `Cycle ${group.cycle.number} contribution recorded.`);
    } catch (e: any) {
      Alert.alert("Failed", e.message);
    } finally {
      setContributing(false);
    }
  }

  async function handleInviteLink() {
    try {
      const res = await apiFetch<{ data: { join_code: string } }>(`/iqub/groups/${group.group_id}`);
      const code = res.data?.join_code;
      if (code) {
        await Share.share({
          message: `Join my Iqub Group!\n\nLink: mesob-user://iqub/join?id=${group.group_id}&code=${code}\n\nOr enter manually:\nGroup ID: ${group.group_id}\nJoin Code: ${code}`,
        });
      } else {
        Alert.alert("Error", "Could not fetch join code");
      }
    } catch (e: any) {
      Alert.alert("Error", e.message);
    }
  }

  const inviteMutation = useMutation({
    mutationFn: async (phone: string) => {
      await apiFetch(`/iqub/groups/${group.group_id}/invitations`, {
        method: "POST",
        body: JSON.stringify({ phone_number: phone }),
      });
    },
    onSuccess: () => {
      Alert.alert("Success", "Invitation sent to the user.");
      setInviteModalVisible(false);
      setInvitePhone("");
    },
    onError: (e: any) => {
      Alert.alert("Error", e.message || "Failed to invite member");
    },
  });

  function handleInvitePhone() {
    if (!invitePhone.trim()) {
      Alert.alert("Validation", "Please enter a phone number");
      return;
    }
    inviteMutation.mutate(invitePhone.trim());
  }

  function handleReminder() {
    Alert.alert("Send Reminder", "Reminder sent to members.");
  }

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Main Card */}
        <View style={styles.mainCard}>
          <View style={styles.cardTop}>
            <View style={styles.cardHeaderLeft}>
              <View style={styles.groupIconWrapper}>
                <HugeiconsIcon icon={UserGroupIcon} size={24} color="#374151" />
              </View>
              <View>
                <View style={styles.titleRow}>
                  <Text style={styles.cardTitle}>{group.name}</Text>
                  {isLeader && (
                    <View style={styles.leaderBadge}>
                      <Text style={styles.leaderBadgeText}>Leader</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.cardSubtitle}>
                  {group.member_limit} Members • {group.frequency.charAt(0).toUpperCase() + group.frequency.slice(1).toLowerCase()}
                </Text>
              </View>
            </View>
            <View style={styles.cardHeaderRight}>
              <Text style={styles.poolLabel}>Total Pool</Text>
              <Text style={styles.poolAmount}>
                ETB {(group.cycle_minor / 100).toLocaleString()}
              </Text>
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.progressSection}>
            <View style={styles.progressRow}>
              <Text style={styles.progressLabel}>Cycle Progress</Text>
              <Text style={styles.progressValue}>{cyclePaid} / {cycleTotal} paid</Text>
            </View>
            <View style={styles.progressBarBg}>
              <View style={[styles.progressBarFill, { width: `${progressPercent}%` }]} />
            </View>
          </View>

          <View style={styles.infoRow}>
            <View style={styles.infoColLeft}>
              <Text style={styles.infoLabel}>Next Collection</Text>
              <Text style={styles.infoValue}>
                {group.cycle?.due_date ? group.cycle.due_date : "Waiting..."}
              </Text>
            </View>
            <View style={styles.infoColRight}>
              <Text style={styles.infoLabel}>Your Position</Text>
              <Text style={[styles.infoValue, { color: "#1B4FDE" }]}>
                {myPosition} / {group.member_limit}
              </Text>
            </View>
          </View>
        </View>

        {/* Payout Order */}
        <Text style={styles.sectionTitle}>Payout Order</Text>

        <View style={styles.listContainer}>
          {membersLoading && <ActivityIndicator color="#1B4FDE" style={{ marginTop: 20 }} />}
          {!membersLoading &&
            sortedMembers.map((m, index) => {
              const isMe = m.user_id === currentUserId;
              const hasPaid = m.cycle_state === "PAID" || m.cycle_state === "RECEIVED";
              
              // Find first name from the design mockup or generate a deterministic name for demo
              const mockupNames = ["Almaz T.", "Helen M.", "You (Selam)", "Tigist K.", "Eyerusalem B."];
              const displayName = isMe ? "You (Selam)" : mockupNames[index % mockupNames.length];

              return (
                <View
                  key={m.membership_id}
                  style={[
                    styles.memberRow,
                    isMe && styles.memberRowActive,
                  ]}
                >
                  <View style={styles.memberLeft}>
                    {hasPaid ? (
                      <View style={styles.checkCircle}>
                        <HugeiconsIcon icon={Tick02Icon} size={16} color="#FFF" />
                      </View>
                    ) : (
                      <View style={[styles.numberCircle, isMe && styles.numberCircleActive]}>
                        <Text style={[styles.numberText, isMe && styles.numberTextActive]}>
                          {index + 1}
                        </Text>
                      </View>
                    )}
                    {/* Placeholder for Avatar */}
                    <View style={styles.avatarPlaceholder} />
                    
                    <View style={styles.memberInfo}>
                      <Text style={[styles.memberName, isMe && styles.memberNameActive]}>
                        {displayName}
                      </Text>
                      <Text style={[
                        styles.memberStatus,
                        hasPaid ? { color: "#10B981" } : isMe ? { color: "#1B4FDE" } : { color: "#6B7280" }
                      ]}>
                        {hasPaid ? "Paid on Apr 20, 2025" : isMe ? "Your turn" : "Upcoming"}
                      </Text>
                    </View>
                  </View>
                  <Text style={[styles.memberAmount, isMe && styles.memberAmountActive]}>
                    ETB {(group.cycle_minor / 100).toLocaleString()}
                  </Text>
                </View>
              );
            })}
        </View>
        <View style={{ height: 160 }} />
      </ScrollView>

      {/* Fixed Bottom Actions */}
      <View style={styles.bottomActions}>
        <TouchableOpacity
          style={[styles.primaryBtn, contributing && { opacity: 0.7 }]}
          onPress={handleContribute}
          disabled={contributing}
        >
          {contributing ? (
            <ActivityIndicator color="#FFF" size="small" />
          ) : (
            <>
              <HugeiconsIcon icon={LockPasswordIcon} size={20} color="#FFF" />
              <View style={styles.primaryBtnTextContainer}>
                <Text style={styles.primaryBtnText}>Contribute Now</Text>
                <Text style={styles.primaryBtnSub}>Secure with PIN</Text>
              </View>
            </>
          )}
        </TouchableOpacity>

        <View style={styles.secondaryActionsRow}>
          <TouchableOpacity style={styles.secondaryBtn} onPress={handleInviteLink}>
            <HugeiconsIcon icon={SentIcon} size={18} color="#1B4FDE" />
            <Text style={styles.secondaryBtnText} numberOfLines={1} adjustsFontSizeToFit>Invite Link</Text>
          </TouchableOpacity>
          <View style={{ width: 12 }} />
          {isLeader && (
            <TouchableOpacity style={styles.secondaryBtn} onPress={() => setInviteModalVisible(true)}>
              <HugeiconsIcon icon={UserGroupIcon} size={18} color="#111827" />
              <Text style={styles.secondaryBtnText} numberOfLines={1} adjustsFontSizeToFit>Add Member</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      <Modal
        visible={inviteModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setInviteModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Invite Member</Text>
            <Text style={styles.modalDesc}>
              Enter the phone number of the user you want to invite. They will receive a notification to join this group.
            </Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. +251911223344"
              value={invitePhone}
              onChangeText={setInvitePhone}
              keyboardType="phone-pad"
              autoCapitalize="none"
              autoFocus
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setInviteModalVisible(false)}
                disabled={inviteMutation.isPending}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalSubmitBtn, inviteMutation.isPending && { opacity: 0.7 }]}
                onPress={handleInvitePhone}
                disabled={inviteMutation.isPending}
              >
                {inviteMutation.isPending ? (
                  <ActivityIndicator color="#FFF" size="small" />
                ) : (
                  <Text style={styles.modalSubmitText}>Invite</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 24,
  },
  mainCard: {
    backgroundColor: "#F4F8FF",
    borderRadius: 24,
    padding: 24,
    marginTop: 8,
  },
  cardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  cardHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  groupIconWrapper: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#E0E7FF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
  },
  leaderBadge: {
    backgroundColor: "#1B4FDE",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    marginLeft: 8,
  },
  leaderBadgeText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "700",
  },
  cardSubtitle: {
    fontSize: 13,
    color: "#6B7280",
    marginTop: 4,
  },
  cardHeaderRight: {
    alignItems: "flex-end",
  },
  poolLabel: {
    fontSize: 12,
    color: "#6B7280",
    marginBottom: 4,
  },
  poolAmount: {
    fontSize: 15,
    fontWeight: "700",
    color: "#111827",
  },
  divider: {
    height: 1,
    backgroundColor: "#E5E7EB",
    marginVertical: 20,
  },
  progressSection: {
    marginBottom: 20,
  },
  progressRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  progressLabel: {
    fontSize: 14,
    color: "#111827",
    fontWeight: "500",
  },
  progressValue: {
    fontSize: 14,
    color: "#111827",
    fontWeight: "500",
  },
  progressBarBg: {
    height: 6,
    backgroundColor: "#E5E7EB",
    borderRadius: 3,
  },
  progressBarFill: {
    height: "100%",
    backgroundColor: "#1B4FDE",
    borderRadius: 3,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  infoColLeft: {
    alignItems: "flex-start",
  },
  infoColRight: {
    alignItems: "flex-end",
  },
  infoLabel: {
    fontSize: 12,
    color: "#6B7280",
    marginBottom: 4,
  },
  infoValue: {
    fontSize: 14,
    fontWeight: "600",
    color: "#111827",
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
    marginTop: 32,
    marginBottom: 16,
  },
  listContainer: {
    flex: 1,
  },
  memberRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 16,
    marginBottom: 8,
  },
  memberRowActive: {
    backgroundColor: "#F4F8FF",
  },
  memberLeft: {
    flexDirection: "row",
    alignItems: "center",
  },
  checkCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#10B981",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16,
  },
  numberCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16,
  },
  numberCircleActive: {
    backgroundColor: "#1B4FDE",
  },
  numberText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
  },
  numberTextActive: {
    color: "#FFFFFF",
  },
  avatarPlaceholder: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#E5E7EB",
    marginRight: 12,
  },
  memberInfo: {
    justifyContent: "center",
  },
  memberName: {
    fontSize: 15,
    fontWeight: "600",
    color: "#111827",
  },
  memberNameActive: {
    color: "#1B4FDE",
  },
  memberStatus: {
    fontSize: 13,
    marginTop: 2,
  },
  memberAmount: {
    fontSize: 15,
    fontWeight: "600",
    color: "#111827",
  },
  memberAmountActive: {
    color: "#1B4FDE",
  },
  bottomActions: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 40,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
  },
  primaryBtn: {
    backgroundColor: "#1B4FDE",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    borderRadius: 16,
    marginBottom: 16,
  },
  primaryBtnTextContainer: {
    marginLeft: 8,
    alignItems: "center",
  },
  primaryBtnText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  primaryBtnSub: {
    color: "#FFFFFF",
    fontSize: 12,
    opacity: 0.8,
  },
  secondaryActionsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    paddingVertical: 14,
    paddingHorizontal: 8,
    borderRadius: 16,
    overflow: "hidden",
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#111827",
    marginLeft: 6,
    flexShrink: 1,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 40,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 8,
  },
  modalDesc: {
    fontSize: 14,
    color: "#6B7280",
    marginBottom: 20,
    lineHeight: 20,
  },
  input: {
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: "#111827",
    marginBottom: 24,
  },
  modalActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 12,
  },
  modalCancelBtn: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    backgroundColor: "#F3F4F6",
  },
  modalCancelText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#4B5563",
  },
  modalSubmitBtn: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
    backgroundColor: "#1B4FDE",
  },
  modalSubmitText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#FFFFFF",
  },
});
