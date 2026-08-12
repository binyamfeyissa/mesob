import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { UserGroupIcon } from "@hugeicons/core-free-icons";
import { shadow } from "../../theme/tokens";

export function IqubGroupCard({ item, index, isLeader, onPress }: any) {
  const isEven = index % 2 === 0;
  
  // Match exactly the colors from screenshot
  const cardBg = isEven ? "#F4F8FF" : "#FFFDF5";
  const iconBg = isEven ? "#E6F0FF" : "#FFF5E5";
  const themeColor = isEven ? "#1B4FDE" : "#D97706";
  
  const badgeText = isLeader ? "Leader" : "Member";
  
  // Fallbacks if data doesn't exist
  const totalPool = item.cycle_minor ? (item.cycle_minor * item.member_limit / 100).toLocaleString() : "0";
  const nextCollection = item.cycle?.due_date ?? "Waiting to start";
  const position = item.cycle?.number ?? 1;
  
  // Format frequency (e.g. "Monthly")
  const freq = item.frequency ? item.frequency.charAt(0).toUpperCase() + item.frequency.slice(1).toLowerCase() : "";

  return (
    <View style={{ marginBottom: 16 }}>
      <TouchableOpacity
        style={[styles.groupCard, { backgroundColor: cardBg }, shadow.sm]}
        onPress={onPress}
        activeOpacity={0.8}
      >
        <View style={styles.cardHeader}>
          <View style={[styles.iconWrapper, { backgroundColor: iconBg }]}>
            <HugeiconsIcon icon={UserGroupIcon} size={24} color={themeColor} />
          </View>
          <View style={styles.cardHeaderInfo}>
            <View style={styles.nameRow}>
              <Text style={styles.groupName}>{item.name}</Text>
              <View style={[styles.badge, { backgroundColor: themeColor }]}>
                <Text style={styles.badgeText}>{badgeText}</Text>
              </View>
            </View>
            <Text style={styles.groupMeta}>{item.member_limit} Members • {freq}</Text>
          </View>
          <View style={styles.poolInfo}>
            <Text style={styles.poolLabel}>Total Pool</Text>
            <Text style={styles.poolValue}>ETB {totalPool}</Text>
          </View>
        </View>

        <View style={styles.cardFooter}>
          <View>
            <Text style={styles.footerLabel}>Next Collection</Text>
            <Text style={styles.footerValue}>{nextCollection}</Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={styles.footerLabel}>Your Position</Text>
            <Text style={[styles.footerValue, { color: themeColor }]}>{position} / {item.member_limit}</Text>
          </View>
        </View>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  groupCard: {
    borderRadius: 24,
    padding: 20,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
  },
  iconWrapper: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },
  cardHeaderInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
  },
  groupName: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#FFF",
  },
  groupMeta: {
    fontSize: 13,
    color: "#6B7280",
  },
  poolInfo: {
    alignItems: "flex-end",
  },
  poolLabel: {
    fontSize: 12,
    color: "#6B7280",
    marginBottom: 4,
  },
  poolValue: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
  },
  cardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  footerLabel: {
    fontSize: 12,
    color: "#6B7280",
    marginBottom: 4,
  },
  footerValue: {
    fontSize: 15,
    fontWeight: "600",
    color: "#111827",
  },
});
