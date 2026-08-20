import React, { useMemo } from "react";
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { HugeiconsIcon } from "@hugeicons/react-native";
import {
  Calendar03Icon,
  UserGroupIcon,
  ArrowRight01Icon,
} from "@hugeicons/core-free-icons";

interface IddirGroupCardProps {
  item: any;
  index: number;
  isLeader: boolean;
  onPress: () => void;
}

const formatETB = (minor: number) => {
  const amount = minor / 100;

  return amount.toLocaleString("en-US", {
    maximumFractionDigits: 0,
  });
};

const formatDate = (value?: string) => {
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
};

const getFrequency = (frequency?: string) => {
  if (!frequency) return "Regular";

  return (
    frequency.charAt(0).toUpperCase() +
    frequency.slice(1).toLowerCase()
  );
};

export function IddirGroupCard({
  item,
  isLeader,
  onPress,
}: IddirGroupCardProps) {
  /* ---------------------------------------------------------------------- */
  /* Pool                                                                   */
  /* ---------------------------------------------------------------------- */

  const totalPool = useMemo(() => {
    const cycleMinor = Number(item?.cycle_minor) || 0;
    const memberLimit = Number(item?.member_limit) || 0;

    return cycleMinor * memberLimit;
  }, [item?.cycle_minor, item?.member_limit]);

  /* ---------------------------------------------------------------------- */
  /* Group data                                                             */
  /* ---------------------------------------------------------------------- */

  const memberLimit = Number(item?.member_limit) || 0;

  const memberCount =
    Number(
      item?.member_count ??
      item?.members_count ??
      item?.current_members ??
      memberLimit
    ) || memberLimit;

  const frequency = getFrequency(item?.frequency);
  const nextCollection = item?.cycle?.due_date;

  const position =
    item?.position ??
    item?.member_position ??
    item?.your_position ??
    item?.cycle?.position ??
    item?.cycle?.member_position ??
    item?.cycle?.number ??
    null;

  const hasPosition =
    position !== null &&
    position !== undefined &&
    position !== "";

  /* ---------------------------------------------------------------------- */
  /* Render                                                                 */
  /* ---------------------------------------------------------------------- */

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.cardContainer,
        pressed && styles.cardPressed,
      ]}
    >
      <LinearGradient
        colors={["#C7D2FE", "#E0E7FF", "#F5F8FF"]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={styles.card}
      >
        {/* -------------------------------------------------------------- */}
        {/* Background Watermark Image (Behind all text)                    */}
        {/* -------------------------------------------------------------- */}

        <Image
          source={require("../../assets/images/mesob icon for light background.png")}
          style={styles.cardWatermark}
          resizeMode="contain"
        />

        {/* -------------------------------------------------------------- */}
        {/* Top section                                                     */}
        {/* -------------------------------------------------------------- */}

        <View style={styles.topSection}>
          <View style={styles.groupIcon}>
            <HugeiconsIcon
              icon={UserGroupIcon}
              size={24}
              color="#1D4ED8"
            />
          </View>

          <View style={styles.groupIdentity}>
            <Text
              style={styles.groupName}
              numberOfLines={1}
            >
              {item?.name || "Iqub Group"}
            </Text>

            <Text style={styles.groupMeta}>
              {memberCount}{" "}
              {memberCount === 1 ? "Member" : "Members"}{" "}
              <Text style={styles.dot}>•</Text>{" "}
              {frequency}
            </Text>
          </View>

          <View style={styles.pool}>
            <View style={[styles.roleBadge, isLeader ? styles.roleBadgeLeader : styles.roleBadgeMember]}>
              <Text style={[styles.roleBadgeText, isLeader ? styles.roleBadgeTextLeader : styles.roleBadgeTextMember]}>
                {isLeader ? "Leader" : "Member"}
              </Text>
            </View>
            <Text style={styles.poolLabel}>Total Pool</Text>
            <Text style={styles.poolAmount}>
              ETB {formatETB(totalPool)}
            </Text>
          </View>
        </View>

        {/* -------------------------------------------------------------- */}
        {/* Divider                                                         */}
        {/* -------------------------------------------------------------- */}

        <View style={styles.divider} />

        {/* -------------------------------------------------------------- */}
        {/* Bottom information                                              */}
        {/* -------------------------------------------------------------- */}

        <View style={styles.bottomSection}>
          <View style={styles.infoBlock}>
            <View style={styles.infoLabelRow}>
              <HugeiconsIcon
                icon={Calendar03Icon}
                size={14}
                color="#475569"
              />

              <Text style={styles.infoLabel}>Next Collection</Text>
            </View>

            <Text style={styles.infoValue}>
              {formatDate(nextCollection)}
            </Text>
          </View>

          <View style={[styles.infoBlock, styles.positionBlock]}>
            <Text style={styles.infoLabel}>Your Position</Text>

            <Text style={styles.positionValue}>
              {hasPosition
                ? `${position} / ${memberLimit}`
                : "—"}
            </Text>
          </View>
        </View>



        {/* -------------------------------------------------------------- */}
        {/* Small navigation affordance                                     */}
        {/* -------------------------------------------------------------- */}

        <View style={styles.arrowButton}>
          <HugeiconsIcon
            icon={ArrowRight01Icon}
            size={16}
            color="#1D4ED8"
          />
        </View>
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cardContainer: {
    borderRadius: 24,
    marginBottom: 12,
    shadowColor: "#0F172A",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 2,
  },

  card: {
    position: "relative",
    overflow: "hidden",
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 17,
  },

  cardPressed: {
    opacity: 0.92,
    transform: [{ scale: 0.992 }],
  },

  /* Top */

  topSection: {
    flexDirection: "row",
    alignItems: "center",
    zIndex: 1,
  },

  groupIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EFF6FF",
    borderWidth: 3,
    borderColor: "#FFFFFF",
    marginRight: 12,
  },

  groupIdentity: {
    flex: 1,
    minWidth: 0,
    paddingRight: 8,
  },

  nameLine: {
    flexDirection: "row",
    alignItems: "center",
    minWidth: 0,
  },

  groupName: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 4,
  },

  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
  },

  groupMeta: {
    fontSize: 12,
    color: "#475569",
    fontWeight: "500",
  },

  roleBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    marginBottom: 4,
  },

  roleBadgeMember: {
    backgroundColor: "#EFF6FF",
    borderWidth: 1,
    borderColor: "#BFDBFE",
  },

  roleBadgeLeader: {
    backgroundColor: "#FEF3C7",
    borderWidth: 1,
    borderColor: "#FDE68A",
  },

  roleBadgeText: {
    fontSize: 9,
    lineHeight: 12,
    fontWeight: "800",
  },

  roleBadgeTextMember: {
    color: "#1D4ED8",
  },

  roleBadgeTextLeader: {
    color: "#B45309",
  },

  dot: {
    color: "#94A3B8",
  },

  /* Pool */

  pool: {
    alignItems: "flex-end",
    minWidth: 82,
  },

  poolLabel: {
    fontSize: 11,
    color: "#475569",
    marginBottom: 3,
  },

  poolAmount: {
    fontSize: 16,
    fontWeight: "800",
    color: "#000000",
    letterSpacing: -0.2,
  },

  /* Divider */

  divider: {
    height: 1,
    backgroundColor: "rgba(148, 163, 184, 0.22)",
    marginTop: 17,
    marginBottom: 14,
  },

  /* Bottom */

  bottomSection: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    paddingRight: 34,
    zIndex: 1,
  },

  infoBlock: {
    minWidth: 0,
  },

  positionBlock: {
    alignItems: "flex-end",
  },

  infoLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },

  infoLabel: {
    fontSize: 11,
    color: "#475569",
  },

  infoValue: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
    marginTop: 5,
  },

  positionValue: {
    fontSize: 17,
    fontWeight: "800",
    color: "#000000",
    marginTop: 5,
  },

  /* Arrow */

  arrowButton: {
    position: "absolute",
    right: 16,
    bottom: 16,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: "#EFF6FF",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#DBEAFE",
    zIndex: 2,
  },

  cardWatermark: {
    position: "absolute",
    right: -50,
    bottom: -50,
    width: 170,
    height: 170,
    opacity: 0.32,
    zIndex: 0,
    pointerEvents: "none",
  },
});