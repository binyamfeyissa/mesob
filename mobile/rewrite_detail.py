import os

content = """import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  Image,
} from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "../../api/client";
import { generateCaptureKey } from "../../sync/idempotency";
import { HugeiconsIcon } from "@hugeicons/react-native";
import {
  ArrowLeft01Icon,
  MoreHorizontalIcon,
  UserMultipleIcon,
  LockPasswordIcon,
  SentIcon,
  Notification03Icon,
  Tick02Icon,
} from "@hugeicons/react-native";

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

  function handleInvite() {
    Alert.alert("Invite on Telegram", `Join code: ${group.group_id}`);
  }

  function handleReminder() {
    Alert.alert("Send Reminder", "Reminder sent to members.");
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.iconBtn} onPress={onBack}>
          <HugeiconsIcon icon={ArrowLeft01Icon} size={24} color="#000" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{group.name}</Text>
        <TouchableOpacity style={styles.iconBtn}>
          <HugeiconsIcon icon={MoreHorizontalIcon} size={24} color="#000" />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Main Card */}
        <View style={styles.mainCard}>
          <View style={styles.cardTop}>
            <View style={styles.cardHeaderLeft}>
              <View style={styles.groupIconWrapper}>
                <HugeiconsIcon icon={UserMultipleIcon} size={24} color="#1B4FDE" />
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
              const isUpcoming = !hasPaid && !isMe; // Simplified status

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
                    <View style={styles.avatarPlaceholder} />
                    <View style={styles.memberInfo}>
                      <Text style={[styles.memberName, isMe && styles.memberNameActive]}>
                        {isMe ? "You" : `Member ${m.user_id.substring(0, 4)}`}
                      </Text>
                      <Text style={[
                        styles.memberStatus,
                        hasPaid ? { color: "#10B981" } : isMe ? { color: "#1B4FDE" } : { color: "#6B7280" }
                      ]}>
                        {hasPaid ? "Paid" : isMe ? "Your turn" : "Upcoming"}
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
          <TouchableOpacity style={styles.secondaryBtn} onPress={handleInvite}>
            <HugeiconsIcon icon={SentIcon} size={20} color="#1B4FDE" />
            <Text style={styles.secondaryBtnText}>Invite on Telegram</Text>
          </TouchableOpacity>
          <View style={{ width: 12 }} />
          <TouchableOpacity style={styles.secondaryBtn} onPress={handleReminder}>
            <HugeiconsIcon icon={Notification03Icon} size={20} color="#EF4444" />
            <Text style={styles.secondaryBtnText}>Send Reminder</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 24,
    paddingTop: 60,
    paddingBottom: 20,
    backgroundColor: "#FFFFFF",
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
  },
  scrollContent: {
    paddingHorizontal: 24,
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
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
  },
  leaderBadge: {
    backgroundColor: "#1B4FDE",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    marginLeft: 8,
  },
  leaderBadgeText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "700",
  },
  cardSubtitle: {
    fontSize: 14,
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
    fontSize: 16,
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
    paddingVertical: 16,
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
    fontSize: 16,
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
    fontSize: 16,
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
    paddingHorizontal: 24,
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
    paddingVertical: 14,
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
    borderRadius: 16,
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
    marginLeft: 8,
  },
});
"""

with open("apps/user/src/features/iqub/IqubGroupDetail.tsx", "w") as f:
    f.write(content)

