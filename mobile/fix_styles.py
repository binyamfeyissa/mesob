import sys

with open('src/features/iqub/IqubGroupDetail.tsx', 'r') as f:
    content = f.read()

# We need to replace the styles object.
idx = content.find('const styles = StyleSheet.create({')
if idx == -1:
    print("styles not found")
    sys.exit(1)

new_styles = """const styles = StyleSheet.create({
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
"""

with open('src/features/iqub/IqubGroupDetail.tsx', 'w') as f:
    f.write(content[:idx] + new_styles)

print("Updated successfully")
