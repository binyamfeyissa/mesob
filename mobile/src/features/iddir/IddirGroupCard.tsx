import React from "react";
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
  Shield01Icon,
  ArrowRight01Icon,
  Coins01Icon,
} from "@hugeicons/core-free-icons";

interface IddirGroupCardProps {
  item: any;
  index?: number;
  isLeader?: boolean;
  onPress: () => void;
  onPayPremium?: () => void;
  onFileClaim?: () => void;
}

const formatETB = (minor: number) => {
  const amount = (minor || 0) / 100;
  return amount.toLocaleString("en-US", {
    maximumFractionDigits: 0,
  });
};

const getFrequency = (frequency?: string) => {
  if (!frequency) return "Monthly";
  return (
    frequency.charAt(0).toUpperCase() +
    frequency.slice(1).toLowerCase()
  );
};

export function IddirGroupCard({
  item,
  isLeader,
  onPress,
  onPayPremium,
  onFileClaim,
}: IddirGroupCardProps) {
  const frequency = getFrequency(item?.frequency);
  const isFacilitator = item?.coverage_status === "FACILITATOR";
  const isActive = item?.coverage_status === "ACTIVE" || isFacilitator;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.cardContainer,
        pressed && styles.cardPressed,
      ]}
    >
      <LinearGradient
        colors={["#FDE68A", "#FEF3C7", "#FFFBEB"]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={styles.card}
      >
        {/* Background Watermark Image */}
        <Image
          source={require("../../assets/images/mesob icon for light background.png")}
          style={styles.cardWatermark}
          resizeMode="contain"
        />

        {/* Top Section */}
        <View style={styles.topSection}>
          <View style={styles.groupIcon}>
            <HugeiconsIcon
              icon={Shield01Icon}
              size={24}
              color="#D97706"
            />
          </View>

          <View style={styles.groupIdentity}>
            <View style={styles.nameLine}>
              <Text style={styles.groupName} numberOfLines={1}>
                {item?.name || "Iddir Group"}
              </Text>

              <View style={styles.roleBadge}>
                <Text style={styles.roleBadgeText}>
                  {isLeader ? "Leader" : "Member"}
                </Text>
              </View>
            </View>

            <Text style={styles.groupMeta}>
              ETB {formatETB(item?.premium_minor)} <Text style={styles.dot}>•</Text> {frequency}
            </Text>
          </View>

          <View style={styles.benefitPool}>
            <Text style={styles.benefitLabel}>Max Benefit</Text>
            <Text style={styles.benefitAmount}>
              ETB {formatETB(item?.benefit_minor)}
            </Text>
          </View>
        </View>

        {/* Divider */}
        <View style={styles.divider} />

        {/* Bottom Section */}
        <View style={styles.bottomSection}>
          <View style={styles.infoBlock}>
            <View style={styles.infoLabelRow}>
              <HugeiconsIcon
                icon={Coins01Icon}
                size={14}
                color="#78350F"
              />
              <Text style={styles.infoLabel}>Premium Rate</Text>
            </View>

            <Text style={styles.infoValue}>
              ETB {formatETB(item?.premium_minor)} / {frequency.toLowerCase()}
            </Text>
          </View>

          <View style={[styles.infoBlock, styles.rightBlock]}>
            <Text style={styles.infoLabel}>Coverage Status</Text>
            <Text style={styles.coverageValue}>
              {isFacilitator ? "Facilitator" : isActive ? "Fully Protected" : "Pending Payment"}
            </Text>
          </View>
        </View>

        {/* Optional Action Buttons */}
        {(onPayPremium || onFileClaim) && (
          <View style={styles.actionsRow}>
            {onPayPremium && (
              <Pressable
                style={({ pressed }) => [
                  styles.actionBtn,
                  styles.payBtn,
                  pressed && { opacity: 0.8 },
                ]}
                onPress={onPayPremium}
              >
                <Text style={styles.payBtnText}>Pay Premium</Text>
              </Pressable>
            )}
            {onFileClaim && (
              <Pressable
                style={({ pressed }) => [
                  styles.actionBtn,
                  styles.claimBtn,
                  pressed && { opacity: 0.8 },
                ]}
                onPress={onFileClaim}
              >
                <Text style={styles.claimBtnText}>File Claim</Text>
              </Pressable>
            )}
          </View>
        )}

        {/* Navigation Arrow */}
        <View style={styles.arrowButton}>
          <HugeiconsIcon
            icon={ArrowRight01Icon}
            size={16}
            color="#D97706"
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
    backgroundColor: "#FEF3C7",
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
    flexShrink: 1,
    fontSize: 16,
    lineHeight: 20,
    fontWeight: "700",
    color: "#451A03",
  },

  roleBadge: {
    flexShrink: 0,
    marginLeft: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: "#D97706",
  },

  roleBadgeText: {
    color: "#FFFFFF",
    fontSize: 9,
    lineHeight: 12,
    fontWeight: "800",
  },

  groupMeta: {
    fontSize: 12,
    color: "#78350F",
    marginTop: 5,
  },

  dot: {
    color: "#B45309",
  },

  benefitPool: {
    alignItems: "flex-end",
    minWidth: 82,
  },

  benefitLabel: {
    fontSize: 11,
    color: "#78350F",
    marginBottom: 3,
  },

  benefitAmount: {
    fontSize: 16,
    fontWeight: "800",
    color: "#451A03",
    letterSpacing: -0.2,
  },

  divider: {
    height: 1,
    backgroundColor: "rgba(180, 83, 9, 0.18)",
    marginTop: 17,
    marginBottom: 14,
  },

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

  rightBlock: {
    alignItems: "flex-end",
  },

  infoLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },

  infoLabel: {
    fontSize: 11,
    color: "#78350F",
  },

  infoValue: {
    fontSize: 15,
    fontWeight: "700",
    color: "#451A03",
    marginTop: 5,
  },

  coverageValue: {
    fontSize: 15,
    fontWeight: "800",
    color: "#92400E",
    marginTop: 5,
  },

  actionsRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 12,
    zIndex: 2,
  },

  actionBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },

  payBtn: {
    backgroundColor: "#D97706",
  },

  payBtnText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "700",
  },

  claimBtn: {
    backgroundColor: "#DC2626",
  },

  claimBtnText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "700",
  },

  arrowButton: {
    position: "absolute",
    right: 16,
    bottom: 16,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: "#FEF3C7",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#FDE68A",
    zIndex: 2,
  },

  cardWatermark: {
    position: "absolute",
    right: -50,
    bottom: -50,
    width: 170,
    height: 170,
    opacity: 0.25,
    zIndex: 0,
    pointerEvents: "none",
  },
});
