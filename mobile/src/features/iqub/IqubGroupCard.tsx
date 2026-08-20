import React, { useMemo } from "react";
import {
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

interface IqubGroupCardProps {
  item: any;
  index?: number;
  isLeader?: boolean;
  onPress: () => void;
}

/* ==========================================================================
   HELPERS
   ========================================================================== */

const formatETB = (minor: number) => {
  const amount = Number(minor || 0) / 100;

  return amount.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
};

const getFrequency = (frequency?: string) => {
  if (!frequency) return "Weekly";

  return (
    frequency.charAt(0).toUpperCase() +
    frequency.slice(1).toLowerCase()
  );
};

const getContribution = (item: any) => {
  /*
   * Support several possible API shapes without changing
   * the backend contract.
   */
  const value =
    item?.your_contribution_minor ??
    item?.yourContributionMinor ??
    item?.contribution_minor ??
    item?.contributionMinor ??
    item?.my_contribution_minor ??
    item?.myContributionMinor ??
    item?.cycle?.your_contribution_minor ??
    item?.cycle?.contribution_minor ??
    item?.cycle?.member_contribution_minor ??
    null;

  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return null;
  }

  return Number(value);
};

const formatCollectionDate = (
  value?: string
) => {
  if (!value) {
    return "Waiting to start";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  const now = new Date();

  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  );

  const startOfDate = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate()
  );

  const diffDays = Math.round(
    (startOfDate.getTime() -
      startOfToday.getTime()) /
    86400000
  );

  const time = date.toLocaleTimeString(
    "en-US",
    {
      hour: "numeric",
      minute: "2-digit",
    }
  );

  if (diffDays === 0) {
    return `Today, ${time}`;
  }

  if (diffDays === 1) {
    return `Tomorrow, ${time}`;
  }

  if (diffDays === -1) {
    return `Yesterday, ${time}`;
  }

  return date.toLocaleDateString(
    "en-US",
    {
      month: "short",
      day: "numeric",
      year:
        date.getFullYear() !==
          now.getFullYear()
          ? "numeric"
          : undefined,
    }
  );
};

/* ==========================================================================
   COMPONENT
   ========================================================================== */

export function IqubGroupCard({
  item,
  onPress,
}: IqubGroupCardProps) {
  /* ------------------------------------------------------------------------
     GROUP INFORMATION
     ------------------------------------------------------------------------ */

  const groupName =
    item?.name || "Iqub Group";

  const memberLimit =
    Number(item?.member_limit) || 0;

  const memberCount =
    Number(
      item?.member_count ??
      item?.members_count ??
      item?.current_members ??
      memberLimit
    ) || 0;

  const frequency = getFrequency(
    item?.frequency
  );

  const nextCollection =
    item?.cycle?.due_date ??
    item?.next_collection ??
    item?.next_collection_at ??
    item?.nextCollection;

  /* ------------------------------------------------------------------------
     CONTRIBUTION
     ------------------------------------------------------------------------ */

  const contribution = useMemo(
    () => getContribution(item),
    [item]
  );

  /* ------------------------------------------------------------------------
     STATUS
     ------------------------------------------------------------------------ */

  const status = String(
    item?.status ??
    item?.group_status ??
    item?.cycle?.status ??
    "active"
  ).toLowerCase();

  const isActive =
    status === "active" ||
    status === "running" ||
    status === "ongoing";

  const statusLabel = isActive
    ? "Active"
    : status.charAt(0).toUpperCase() +
    status.slice(1);

  /* ------------------------------------------------------------------------
     RENDER
     ------------------------------------------------------------------------ */

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.container,
        pressed && styles.pressed,
      ]}
    >
      <LinearGradient
        colors={[
          "#0849B8",
          "#0759D4",
          "#0A63D9",
        ]}
        start={{
          x: 0,
          y: 0,
        }}
        end={{
          x: 1,
          y: 1,
        }}
        style={styles.card}
      >
        {/* ================================================================
            SUBTLE BRAND PATTERN

            Kept intentionally low contrast. The pattern should support
            the blue surface, not compete with the information.
            ================================================================ */}

        <View
          pointerEvents="none"
          style={styles.pattern}
        >
          <View
            style={[
              styles.patternDiamond,
              styles.patternDiamondOne,
            ]}
          />

          <View
            style={[
              styles.patternDiamond,
              styles.patternDiamondTwo,
            ]}
          />

          <View
            style={[
              styles.patternDiamond,
              styles.patternDiamondThree,
            ]}
          />

          <View
            style={[
              styles.patternCircle,
              styles.patternCircleOne,
            ]}
          />

          <View
            style={[
              styles.patternCircle,
              styles.patternCircleTwo,
            ]}
          />
        </View>

        {/* ================================================================
            TOP ROW
            ================================================================ */}

        <View style={styles.topRow}>
          {/* Group icon */}

          <View style={styles.groupIcon}>
            <HugeiconsIcon
              icon={UserGroupIcon}
              size={21}
              color="#FFFFFF"
              strokeWidth={1.8}
            />
          </View>

          {/* Identity */}

          <View style={styles.identity}>
            <Text
              numberOfLines={1}
              style={styles.groupName}
            >
              {groupName}
            </Text>

            <Text style={styles.groupMeta}>
              {memberCount}{" "}
              {memberCount === 1
                ? "Member"
                : "Members"}

              <Text style={styles.metaDot}>
                {"  "}•{"  "}
              </Text>

              {frequency}
            </Text>

            <View style={styles.statusPill}>
              <View
                style={[
                  styles.statusDot,
                  !isActive &&
                  styles.statusDotInactive,
                ]}
              />

              <Text
                style={[
                  styles.statusText,
                  !isActive &&
                  styles.statusTextInactive,
                ]}
              >
                {statusLabel}
              </Text>
            </View>
          </View>

          {/* Navigation */}

          <View style={styles.arrowButton}>
            <HugeiconsIcon
              icon={ArrowRight01Icon}
              size={18}
              color="#FFFFFF"
              strokeWidth={2}
            />
          </View>
        </View>

        {/* ================================================================
            BOTTOM INFORMATION
            ================================================================ */}

        <View style={styles.bottomRow}>
          {/* Next collection */}

          <View style={styles.collectionBlock}>
            <View style={styles.labelRow}>
              <HugeiconsIcon
                icon={Calendar03Icon}
                size={13}
                color="rgba(255,255,255,0.68)"
                strokeWidth={1.7}
              />

              <Text style={styles.label}>
                Next collection
              </Text>
            </View>

            <Text
              numberOfLines={1}
              style={styles.value}
            >
              {formatCollectionDate(
                nextCollection
              )}
            </Text>
          </View>

          {/* Vertical separator */}

          <View style={styles.verticalDivider} />

          {/* Contribution */}

          <View
            style={styles.contributionBlock}
          >
            <Text style={styles.label}>
              Your contribution
            </Text>

            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              style={styles.contribution}
            >
              {contribution !== null
                ? `ETB ${formatETB(
                  contribution
                )}`
                : "—"}
            </Text>
          </View>
        </View>
      </LinearGradient>
    </Pressable>
  );
}

/* ==========================================================================
   STYLES
   ========================================================================== */

const styles = StyleSheet.create({
  /* =========================================================================
     CARD
     ========================================================================= */

  container: {
    width: "100%",
    borderRadius: 23,
    marginBottom: 16,

    shadowColor: "#0B43A9",
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 0.15,
    shadowRadius: 16,

    elevation: 5,
  },

  pressed: {
    transform: [
      {
        scale: 0.99,
      },
    ],
    opacity: 0.96,
  },

  card: {
    height: 122,
    borderRadius: 23,
    paddingHorizontal: 18,
    paddingVertical: 15,
    overflow: "hidden",
    position: "relative",
  },

  /* =========================================================================
     PATTERN

     This intentionally isn't an Image because the pattern should never
     become visually dominant. It gives us the same branded texture while
     remaining extremely subtle.
     ========================================================================= */

  pattern: {
    position: "absolute",
    right: -22,
    top: -30,
    width: 190,
    height: 180,
    opacity: 0.09,
  },

  patternDiamond: {
    position: "absolute",
    width: 54,
    height: 54,
    borderWidth: 3,
    borderColor: "#FFFFFF",
    transform: [
      {
        rotate: "45deg",
      },
    ],
  },

  patternDiamondOne: {
    right: 40,
    top: 18,
  },

  patternDiamondTwo: {
    right: -5,
    top: 72,
    width: 42,
    height: 42,
  },

  patternDiamondThree: {
    right: 80,
    top: 92,
    width: 34,
    height: 34,
  },

  patternCircle: {
    position: "absolute",
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 3,
    borderColor: "#FFFFFF",
  },

  patternCircleOne: {
    right: 105,
    top: 5,
  },

  patternCircleTwo: {
    right: 0,
    top: 5,
    width: 35,
    height: 35,
    borderRadius: 18,
  },

  /* =========================================================================
     TOP
     ========================================================================= */

  topRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    zIndex: 2,
  },

  groupIcon: {
    width: 45,
    height: 45,
    borderRadius: 23,

    backgroundColor:
      "rgba(255,255,255,0.15)",

    borderWidth: 1,
    borderColor:
      "rgba(255,255,255,0.25)",

    alignItems: "center",
    justifyContent: "center",

    marginRight: 11,
  },

  identity: {
    flex: 1,
    minWidth: 0,
  },

  groupName: {
    color: "#FFFFFF",
    fontSize: 16,
    lineHeight: 19,
    fontWeight: "800",
    letterSpacing: -0.25,
  },

  groupMeta: {
    color: "rgba(255,255,255,0.72)",
    fontSize: 10.5,
    lineHeight: 14,
    fontWeight: "500",
    marginTop: 2,
  },

  metaDot: {
    color: "rgba(255,255,255,0.42)",
  },

  /* =========================================================================
     STATUS
     ========================================================================= */

  statusPill: {
    alignSelf: "flex-start",
    height: 21,
    paddingHorizontal: 8,
    borderRadius: 11,

    backgroundColor:
      "rgba(30, 132, 255, 0.85)",

    flexDirection: "row",
    alignItems: "center",

    marginTop: 5,
  },

  statusDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: "#9ED5FF",
    marginRight: 5,
  },

  statusDotInactive: {
    backgroundColor: "#CBD5E1",
  },

  statusText: {
    color: "#FFFFFF",
    fontSize: 9.5,
    lineHeight: 11,
    fontWeight: "700",
  },

  statusTextInactive: {
    color: "#E2E8F0",
  },

  /* =========================================================================
     ARROW
     ========================================================================= */

  arrowButton: {
    width: 40,
    height: 40,
    borderRadius: 20,

    backgroundColor:
      "rgba(255,255,255,0.20)",

    alignItems: "center",
    justifyContent: "center",

    marginLeft: 8,
    marginTop: 1,

    borderWidth: 1,
    borderColor:
      "rgba(255,255,255,0.10)",
  },

  /* =========================================================================
     BOTTOM
     ========================================================================= */

  bottomRow: {
    flexDirection: "row",
    alignItems: "flex-end",

    marginTop: "auto",

    zIndex: 2,
  },

  collectionBlock: {
    flex: 1,
    minWidth: 0,
  },

  contributionBlock: {
    flex: 0.72,
    minWidth: 0,
    paddingLeft: 15,
  },

  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },

  label: {
    color: "rgba(255,255,255,0.65)",
    fontSize: 9.5,
    lineHeight: 12,
    fontWeight: "500",
  },

  value: {
    color: "#FFFFFF",
    fontSize: 12.5,
    lineHeight: 16,
    fontWeight: "600",
    marginTop: 3,
  },

  contribution: {
    color: "#FFFFFF",
    fontSize: 14,
    lineHeight: 17,
    fontWeight: "800",
    marginTop: 3,
  },

  verticalDivider: {
    width: 1,
    height: 38,
    backgroundColor:
      "rgba(255,255,255,0.18)",
  },
});