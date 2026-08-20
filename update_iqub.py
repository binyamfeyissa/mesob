import re
import sys

with open('mobile/src/features/iqub/IqubGroupDetail.tsx', 'r') as f:
    content = f.read()

# Add SparklesIcon and Target02Icon to imports
icons_import_pattern = re.compile(r'import \{\n(.*?)\n\} from "@hugeicons/core-free-icons";', re.DOTALL)
def add_icons(match):
    icons = match.group(1).split(',\n')
    icons = [i.strip() for i in icons if i.strip()]
    icons.extend(['SparklesIcon', 'Target02Icon'])
    icons = sorted(list(set(icons)))
    return 'import {\n  ' + ',\n  '.join(icons) + ',\n} from "@hugeicons/core-free-icons";'

content = icons_import_pattern.sub(add_icons, content)

jsx_start = content.find('return (')
if jsx_start == -1:
    print("Could not find return statement")
    sys.exit(1)

new_jsx = """return (
    <View style={styles.screen}>
      {/* ================================================================== */}
      {/* Header                                                             */}
      {/* ================================================================== */}
      
      <View style={styles.header}>
        <Pressable onPress={onBack} style={styles.headerButton}>
          <HugeiconsIcon icon={ArrowLeft01Icon} size={24} color="#111827" />
        </Pressable>
        
        <View style={styles.headerTitleWrap}>
          <View style={styles.headerTitleRow}>
            <View style={styles.headerAvatar}>
              <HugeiconsIcon icon={UserGroupIcon} size={18} color="#059669" />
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

      {/* ================================================================== */}
      {/* Content                                                            */}
      {/* ================================================================== */}

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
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

        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <View>
              <Text style={styles.heroBalanceLabel}>Group balance</Text>
              <Text style={styles.heroBalanceValue}>
                {formatETBFromMinor(group.cycle_minor * cyclePaid)}
              </Text>
            </View>

            <View style={styles.heroGoalBadge}>
              <HugeiconsIcon icon={Target02Icon} size={14} color="#FFFFFF" />
              <View style={styles.heroGoalTextWrap}>
                <Text style={styles.heroGoalLabel}>Goal</Text>
                <Text style={styles.heroGoalValue}>
                  {formatETBFromMinor(group.cycle_minor * group.member_limit)}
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
          </View>

          <View style={styles.heroWhiteCard}>
            <View style={styles.heroWhiteCardItem}>
              <View style={styles.heroWhiteCardIcon}>
                <HugeiconsIcon icon={Calendar03Icon} size={20} color="#64748B" />
              </View>
              <View style={styles.heroWhiteCardTextWrap}>
                <Text style={styles.heroWhiteCardLabel}>Next collection</Text>
                <Text style={styles.heroWhiteCardValue}>{formatDate(cycle?.due_date)}</Text>
              </View>
            </View>

            <View style={styles.heroWhiteCardDivider} />

            <Pressable 
              style={styles.heroWhiteCardItem} 
              onPress={() => isLeader || isAgent ? setInviteModalVisible(true) : null}
            >
              <View style={styles.heroWhiteCardIconLight}>
                <HugeiconsIcon icon={Add01Icon} size={20} color="#059669" />
              </View>
              <View style={styles.heroWhiteCardTextWrap}>
                <Text style={styles.heroWhiteCardLabel}>Add / Invite</Text>
                <Text style={styles.heroWhiteCardValueRegular}>Manage group</Text>
              </View>
              <HugeiconsIcon icon={ArrowRight01Icon} size={16} color="#94A3B8" />
            </Pressable>
          </View>
        </View>

        {/* ---------------------------------------------------------------- */}
        {/* Agent Facilitator Control Hub                                    */}
        {/* ---------------------------------------------------------------- */}

        {(isAgent || isLeader) && group.status !== "ACTIVE" && (
          <View style={styles.agentActionRow}>
            <Pressable
              style={({ pressed }) => [styles.agentPrimaryAction, pressed && styles.actionPressed]}
              onPress={() => setInviteModalVisible(true)}
            >
              <HugeiconsIcon icon={Add01Icon} size={16} color="#FFFFFF" />
              <Text style={styles.agentPrimaryActionText}>Add Member</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [styles.agentSecondaryAction, pressed && styles.actionPressed]}
              onPress={handleInviteLink}
            >
              <HugeiconsIcon icon={Share01Icon} size={16} color="#173B8F" />
              <Text style={styles.agentSecondaryActionText}>Share Code</Text>
            </Pressable>
          </View>
        )}

        {/* ---------------------------------------------------------------- */}
        {/* Payout order                                                     */}
        {/* ---------------------------------------------------------------- */}

        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>Payout order</Text>
            <Text style={styles.sectionSubtitle}>Who gets the payout and when</Text>
          </View>
        </View>

        {/* ---------------------------------------------------------------- */}
        {/* Member list                                                      */}
        {/* ---------------------------------------------------------------- */}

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
            sortedMembers.map((member, index) => {
              const isMe = member.user_id === currentUserId || member.user_id === user?.userId;
              const paid = isPaidState(member.cycle_state);
              const status = getMemberStatus(member, index, currentUserId);

              return (
                <View key={member.membership_id} style={[styles.memberRow, isMe && styles.memberRowMe]}>
                  {/* Position */}
                  <View style={[styles.positionCircle, isMe ? styles.positionCircleMe : null, paid && styles.positionCirclePaid]}>
                    <Text style={[styles.positionNumber, isMe ? styles.positionNumberMe : null, paid && styles.positionNumberPaid]}>
                      {member.payout_order || index + 1}
                    </Text>
                  </View>

                  {/* Avatar */}
                  <View style={[styles.avatar, isMe && styles.avatarMe]}>
                    <HugeiconsIcon icon={UserGroupIcon} size={18} color={isMe ? "#059669" : "#94A3B8"} />
                  </View>

                  {/* Member info */}
                  <View style={styles.memberInfo}>
                    <View style={styles.memberNameRow}>
                      <Text style={[styles.memberName, isMe && styles.memberNameMe]} numberOfLines={1}>
                        {isMe ? "You (Selam)" : `Member ${member.payout_order || index + 1}`}
                      </Text>
                      {isMe && (
                        <View style={styles.nextBadge}>
                          <Text style={styles.nextBadgeText}>Next</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.memberStatusText}>
                      {isMe ? "" : index === 0 ? "After you" : "Upcoming"}
                    </Text>
                  </View>

                  {/* Amount */}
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
              !hasCycle && !isLeader && styles.contributeButtonDisabled,
              contributing && styles.contributeButtonDisabled,
              pressed && (hasCycle || isLeader) && !contributing && styles.actionPressed,
            ]}
            onPress={!hasCycle && isLeader ? () => startMutation.mutate() : handleContribute}
            disabled={contributing || startMutation.isPending || (!hasCycle && !isLeader)}
          >
            {contributing || startMutation.isPending ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <>
                <View style={styles.contributeIcon}>
                  <HugeiconsIcon icon={!hasCycle && isLeader ? SparklesIcon : LockPasswordIcon} size={20} color="#FFFFFF" />
                </View>
                <View style={styles.contributeTextWrap}>
                  <Text style={styles.contributeTitle}>
                    {hasCycle ? "Contribute Now" : isLeader ? "Start group cycle" : "Cycle Not Started"}
                  </Text>
                  <Text style={styles.contributeSubtitle}>
                    {hasCycle
                      ? `${formatETBFromMinor(group.cycle_minor)} • Secure with PIN`
                      : isLeader ? "Begin the first payout cycle" : "You'll be able to contribute when it opens"}
                  </Text>
                </View>
                <HugeiconsIcon icon={ArrowRight01Icon} size={20} color="#FFFFFF" />
              </>
            )}
          </Pressable>
        </View>
      )}

      {/* ================================================================== */}
      {/* Add member modal                                                   */}
      {/* ================================================================== */}
"""

jsx_end = """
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
    </View>
  );
}
"""

styles_jsx = """
/* ========================================================================== */
/* Styles                                                                     */
/* ========================================================================== */

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#FFFFFF" },
  scrollContent: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 110 },
  
  header: {
    paddingHorizontal: 16,
    paddingTop: Platform.OS === "ios" ? 50 : 20,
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
    backgroundColor: "#E8F8F0",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1E293B",
  },
  leaderBadge: {
    backgroundColor: "#E8F8F0",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  leaderBadgeText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#059669",
  },
  headerSubtitle: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 4,
  },

  heroCard: {
    backgroundColor: "#173B8F", // Changed from green #10B981 to blue
    borderRadius: 24,
    paddingTop: 24,
    paddingHorizontal: 20,
    paddingBottom: 20,
    marginBottom: 24,
  },
  heroTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  heroBalanceLabel: {
    fontSize: 12,
    color: "rgba(255,255,255,0.8)",
    marginBottom: 8,
  },
  heroBalanceValue: {
    fontSize: 32,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  heroGoalBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.15)",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 8,
  },
  heroGoalTextWrap: {
    justifyContent: "center",
  },
  heroGoalLabel: {
    fontSize: 10,
    color: "rgba(255,255,255,0.8)",
  },
  heroGoalValue: {
    fontSize: 11,
    fontWeight: "700",
    color: "#FFFFFF",
  },

  progressArea: {
    marginTop: 24,
    marginBottom: 24,
  },
  progressTrack: {
    height: 6,
    backgroundColor: "rgba(255,255,255,0.2)",
    borderRadius: 3,
    overflow: "hidden",
    marginBottom: 8,
  },
  progressFill: {
    height: "100%",
    backgroundColor: "#FFFFFF",
    borderRadius: 3,
  },
  progressLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  progressLabelText: {
    fontSize: 13,
    fontWeight: "500",
    color: "#FFFFFF",
  },

  heroWhiteCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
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
    marginHorizontal: 16,
  },
  heroWhiteCardIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  heroWhiteCardIconLight: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#E8F8F0",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  heroWhiteCardTextWrap: {
    flex: 1,
  },
  heroWhiteCardLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: "#64748B",
    marginBottom: 2,
  },
  heroWhiteCardValue: {
    fontSize: 14,
    fontWeight: "700",
    color: "#173B8F",
  },
  heroWhiteCardValueRegular: {
    fontSize: 14,
    fontWeight: "500",
    color: "#475569",
  },

  sectionHeader: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1E293B",
  },
  sectionSubtitle: {
    fontSize: 13,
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
    backgroundColor: "#173B8F", // Changed from green to primary blue
  },
  positionCirclePaid: {
    backgroundColor: "#059669",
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
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  avatarMe: {
    backgroundColor: "#E8F8F0",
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
    fontWeight: "600",
    color: "#1E293B",
  },
  memberNameMe: {
    color: "#1E293B",
  },
  nextBadge: {
    backgroundColor: "#E8F8F0",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
  },
  nextBadgeText: {
    fontSize: 10,
    fontWeight: "600",
    color: "#059669",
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
    left: 16,
    right: 16,
    bottom: Platform.OS === "ios" ? 24 : 16,
  },
  contributeButton: {
    height: 64,
    borderRadius: 20,
    backgroundColor: "#173B8F", // primary blue
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    shadowColor: "#173B8F",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  contributeButtonDisabled: {
    backgroundColor: "#94A3B8",
    shadowOpacity: 0,
    elevation: 0,
  },
  contributeIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.15)",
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
"""

with open('mobile/src/features/iqub/IqubGroupDetail.tsx', 'w') as f:
    f.write(content[:jsx_start] + new_jsx + jsx_end + styles_jsx)

