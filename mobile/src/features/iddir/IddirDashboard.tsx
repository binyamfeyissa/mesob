import React, { useMemo } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "../../api/client";
import { LinearGradient } from "expo-linear-gradient";
import { HugeiconsIcon } from "@hugeicons/react-native";
import {
  Shield01Icon,
  PlusSignIcon,
  CheckmarkCircle02Icon,
  Alert01Icon,
  ArrowRight01Icon,
  Coins01Icon,
  Calendar03Icon,
} from "@hugeicons/core-free-icons";
import { colors, spacing, radius, shadow } from "../../theme/tokens";

interface IddirGroup {
  group_id: string;
  name: string;
  premium_minor: number;
  benefit_minor: number;
  frequency: string;
  coverage_status: string;
}

interface IddirDashboardProps {
  onCreateIddir: () => void;
  onSelectGroup: (groupId: string, groupName: string) => void;
}

const FILTERS = [
  "All",
  "Active",
  "Payment Due",
  "Lapsed",
] as const;

type FilterType = (typeof FILTERS)[number];

export function IddirDashboard({
  onCreateIddir,
  onSelectGroup,
}: IddirDashboardProps) {
  const [activeTab, setActiveTab] =
    React.useState<FilterType>("All");

  /* ---------------------------------------------------------------------- */
  /* Data                                                                   */
  /* ---------------------------------------------------------------------- */

  const {
    data,
    isLoading,
    isError,
    refetch,
    isRefetching,
  } = useQuery({
    queryKey: ["iddir-groups"],
    queryFn: () =>
      apiFetch<{ data: IddirGroup[] }>(
        "/iddir/groups"
      ),
  });

  const groups = data?.data ?? [];

  /* ---------------------------------------------------------------------- */
  /* Filtered groups                                                        */
  /* ---------------------------------------------------------------------- */

  const filteredGroups = useMemo(() => {
    switch (activeTab) {
      case "Active":
        return groups.filter(
          (group) =>
            group.coverage_status === "ACTIVE" ||
            group.coverage_status === "FACILITATOR"
        );

      case "Payment Due":
        return groups.filter(
          (group) =>
            group.coverage_status === "PAYMENT_DUE"
        );

      case "Lapsed":
        return groups.filter(
          (group) =>
            group.coverage_status === "LAPSED"
        );

      case "All":
      default:
        return groups;
    }
  }, [groups, activeTab]);

  /* ---------------------------------------------------------------------- */
  /* Summary                                                                */
  /* ---------------------------------------------------------------------- */

  const totalCoverageMinor = useMemo(() => {
    return groups.reduce(
      (total, group) =>
        total + (Number(group.benefit_minor) || 0),
      0
    );
  }, [groups]);

  const activeGroupsCount = useMemo(() => {
    return groups.filter(
      (group) =>
        group.coverage_status === "ACTIVE" ||
        group.coverage_status === "FACILITATOR"
    ).length;
  }, [groups]);

  const paymentDueCount = useMemo(() => {
    return groups.filter(
      (group) =>
        group.coverage_status === "PAYMENT_DUE"
    ).length;
  }, [groups]);

  const lapsedCount = useMemo(() => {
    return groups.filter(
      (group) =>
        group.coverage_status === "LAPSED"
    ).length;
  }, [groups]);

  /* ---------------------------------------------------------------------- */
  /* Helpers                                                                */
  /* ---------------------------------------------------------------------- */

  const formatETB = (minor: number) => {
    const amount = (Number(minor) || 0) / 100;

    return `ETB ${amount.toLocaleString("en-US", {
      maximumFractionDigits: 0,
    })}`;
  };

  const getFrequencyLabel = (frequency: string) => {
    if (!frequency) return "Regular";

    return (
      frequency.charAt(0).toUpperCase() +
      frequency.slice(1).toLowerCase()
    );
  };

  const getStatusProps = (status: string) => {
    switch (status) {
      case "ACTIVE":
        return {
          label: "Coverage Active",
          shortLabel: "Active",
          color: "#059669",
          background: "#ECFDF5",
          border: "#A7F3D0",
          icon: CheckmarkCircle02Icon,
        };

      case "PAYMENT_DUE":
        return {
          label: "Payment Due",
          shortLabel: "Payment Due",
          color: "#D97706",
          background: "#FFF7ED",
          border: "#FED7AA",
          icon: Alert01Icon,
        };

      case "LAPSED":
        return {
          label: "Lapsed",
          shortLabel: "Lapsed",
          color: "#DC2626",
          background: "#FEF2F2",
          border: "#FECACA",
          icon: Alert01Icon,
        };

      default:
        return {
          label: status || "Unknown",
          shortLabel: status || "Unknown",
          color: "#64748B",
          background: "#F8FAFC",
          border: "#E2E8F0",
          icon: Alert01Icon,
        };
    }
  };

  const getFilterCount = (
    filter: FilterType
  ) => {
    switch (filter) {
      case "All":
        return groups.length;

      case "Active":
        return activeGroupsCount;

      case "Payment Due":
        return paymentDueCount;

      case "Lapsed":
        return lapsedCount;

      default:
        return 0;
    }
  };

  /* ---------------------------------------------------------------------- */
  /* Loading                                                                */
  /* ---------------------------------------------------------------------- */

  if (isLoading && !isRefetching) {
    return (
      <View
        style={[
          styles.container,
          styles.loadingContainer,
        ]}
      >
        <View style={styles.loadingIcon}>
          <HugeiconsIcon
            icon={Shield01Icon}
            size={25}
            color={colors.primary}
          />
        </View>

        <ActivityIndicator
          size="small"
          color={colors.primary}
        />

        <Text style={styles.loadingTitle}>
          Loading your Iddirs
        </Text>

        <Text style={styles.loadingSubtitle}>
          Getting your community groups ready...
        </Text>
      </View>
    );
  }

  /* ---------------------------------------------------------------------- */
  /* Main UI                                                                */
  /* ---------------------------------------------------------------------- */

  return (
    <View style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={refetch}
            tintColor={colors.primary}
          />
        }
      >
        {/* ---------------------------------------------------------------- */}
        {/* Page intro                                                        */}
        {/* ---------------------------------------------------------------- */}

        <View style={styles.intro}>
          <View style={styles.introText}>
            <Text style={styles.eyebrow}>
              COMMUNITY PROTECTION
            </Text>

            <Text style={styles.pageTitle}>
              Iddir
            </Text>

            <Text style={styles.pageDescription}>
              Stay connected to the communities
              that support you.
            </Text>
          </View>

          <View style={styles.introIcon}>
            <HugeiconsIcon
              icon={Shield01Icon}
              size={30}
              color={colors.primary}
            />
          </View>
        </View>

        {/* ---------------------------------------------------------------- */}
        {/* Overview                                                         */}
        {/* ---------------------------------------------------------------- */}

        <View style={styles.overviewCard}>
          <View style={styles.overviewMain}>
            <Text style={styles.overviewLabel}>
              Your Iddir groups
            </Text>

            <Text style={styles.overviewValue}>
              {groups.length}{" "}
              {groups.length === 1
                ? "active group"
                : "groups"}
            </Text>

            <View style={styles.overviewMeta}>
              <View style={styles.metaDot} />

              <Text style={styles.overviewMetaText}>
                {activeGroupsCount} currently covered
              </Text>
            </View>
          </View>

          <View style={styles.coverageBlock}>
            <View style={styles.coverageIcon}>
              <HugeiconsIcon
                icon={Shield01Icon}
                size={16}
                color="#047857"
              />
            </View>

            <Text style={styles.coverageLabel}>
              Total coverage
            </Text>

            <Text style={styles.coverageValue}>
              {formatETB(totalCoverageMinor)}
            </Text>
          </View>
        </View>

        {/* ---------------------------------------------------------------- */}
        {/* Section heading                                                   */}
        {/* ---------------------------------------------------------------- */}

        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>
              My Iddir Groups
            </Text>

            <Text style={styles.sectionSubtitle}>
              Manage your community memberships
            </Text>
          </View>
        </View>

        {/* ---------------------------------------------------------------- */}
        {/* Filters                                                           */}
        {/* ---------------------------------------------------------------- */}

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filtersContainer}
        >
          {FILTERS.map((filter) => {
            const isActive =
              activeTab === filter;

            const count =
              getFilterCount(filter);

            return (
              <Pressable
                key={filter}
                onPress={() =>
                  setActiveTab(filter)
                }
                style={({ pressed }) => [
                  styles.filterButton,
                  isActive &&
                  styles.filterButtonActive,
                  pressed &&
                  styles.filterPressed,
                ]}
              >
                <Text
                  style={[
                    styles.filterText,
                    isActive &&
                    styles.filterTextActive,
                  ]}
                >
                  {filter}
                </Text>

                <View
                  style={[
                    styles.filterCount,
                    isActive &&
                    styles.filterCountActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.filterCountText,
                      isActive &&
                      styles.filterCountTextActive,
                    ]}
                  >
                    {count}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* ---------------------------------------------------------------- */}
        {/* Group list                                                        */}
        {/* ---------------------------------------------------------------- */}

        <View style={styles.listContainer}>
          {isError ? (
            <View style={styles.emptyCard}>
              <View
                style={[
                  styles.emptyIcon,
                  {
                    backgroundColor:
                      "#FEF2F2",
                  },
                ]}
              >
                <HugeiconsIcon
                  icon={Alert01Icon}
                  size={25}
                  color="#DC2626"
                />
              </View>

              <Text style={styles.emptyTitle}>
                Couldn't load your Iddirs
              </Text>

              <Text style={styles.emptyDescription}>
                Something went wrong while getting
                your community groups.
              </Text>

              <Pressable
                style={styles.retryButton}
                onPress={() => refetch()}
              >
                <Text style={styles.retryButtonText}>
                  Try Again
                </Text>
              </Pressable>
            </View>
          ) : filteredGroups.length === 0 ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIcon}>
                <HugeiconsIcon
                  icon={
                    activeTab === "All"
                      ? Shield01Icon
                      : CheckmarkCircle02Icon
                  }
                  size={25}
                  color={colors.primary}
                />
              </View>

              <Text style={styles.emptyTitle}>
                {activeTab === "All"
                  ? "No Iddir groups yet"
                  : `No ${activeTab.toLowerCase()} groups`}
              </Text>

              <Text style={styles.emptyDescription}>
                {activeTab === "All"
                  ? "Create your first Iddir group and build a stronger community safety net."
                  : `You don't have any groups in the ${activeTab.toLowerCase()} category right now.`}
              </Text>

              {activeTab === "All" && (
                <Pressable
                  style={styles.emptyPrimaryButton}
                  onPress={onCreateIddir}
                >
                  <HugeiconsIcon
                    icon={PlusSignIcon}
                    size={18}
                    color="#FFFFFF"
                  />

                  <Text
                    style={styles.emptyPrimaryText}
                  >
                    Create an Iddir
                  </Text>
                </Pressable>
              )}
            </View>
          ) : (
            filteredGroups.map(
              (group, index) => {
                const statusProps =
                  getStatusProps(
                    group.coverage_status
                  );

                const StatusIcon =
                  statusProps.icon;

                const frequency =
                  getFrequencyLabel(
                    group.frequency
                  );

                return (
                  <Pressable
                    key={group.group_id}
                    onPress={() =>
                      onSelectGroup(
                        group.group_id,
                        group.name
                      )
                    }
                    style={({ pressed }) => [
                      styles.groupCardContainer,
                      pressed &&
                      styles.cardPressed,
                    ]}
                  >
                    <LinearGradient
                      colors={
                        index % 2 === 0
                          ? [
                            "#F3F7FF",
                            "#F7F9FF",
                            "#FFFFFF",
                          ]
                          : [
                            "#FFFBF2",
                            "#FFFDF8",
                            "#FFFFFF",
                          ]
                      }
                      start={{
                        x: 0,
                        y: 0,
                      }}
                      end={{
                        x: 1,
                        y: 1,
                      }}
                      style={styles.groupCard}
                    >
                      {/* ------------------------------------------------ */}
                      {/* Decorative watermark                            */}
                      {/* ------------------------------------------------ */}

                      <Image
                        source={require("../../assets/images/mesob icon for light background.png")}
                        style={styles.cardWatermark}
                        resizeMode="contain"
                      />

                      {/* ------------------------------------------------ */}
                      {/* Card top                                          */}
                      {/* ------------------------------------------------ */}

                      <View style={styles.cardTop}>
                        <View
                          style={[
                            styles.groupIconContainer,
                            index % 2 === 0
                              ? styles.blueIcon
                              : styles.goldIcon,
                          ]}
                        >
                          <HugeiconsIcon
                            icon={Shield01Icon}
                            size={25}
                            color={
                              index % 2 === 0
                                ? "#2453C5"
                                : "#D99000"
                            }
                          />
                        </View>

                        <View style={styles.groupIdentity}>
                          <Text
                            style={styles.groupName}
                            numberOfLines={1}
                          >
                            {group.name}
                          </Text>

                          <View
                            style={[
                              styles.statusBadge,
                              {
                                backgroundColor:
                                  statusProps.background,
                                borderColor:
                                  statusProps.border,
                              },
                            ]}
                          >
                            <HugeiconsIcon
                              icon={StatusIcon}
                              size={13}
                              color={
                                statusProps.color
                              }
                            />

                            <Text
                              style={[
                                styles.statusBadgeText,
                                {
                                  color:
                                    statusProps.color,
                                },
                              ]}
                            >
                              {statusProps.label}
                            </Text>
                          </View>
                        </View>

                        <View
                          style={styles.benefitBlock}
                        >
                          <Text
                            style={
                              styles.benefitLabel
                            }
                          >
                            Benefit Payout
                          </Text>

                          <Text
                            style={
                              styles.benefitAmount
                            }
                          >
                            {formatETB(
                              group.benefit_minor
                            )}
                          </Text>
                        </View>
                      </View>

                      {/* ------------------------------------------------ */}
                      {/* Divider                                          */}
                      {/* ------------------------------------------------ */}

                      <View style={styles.divider} />

                      {/* ------------------------------------------------ */}
                      {/* Card bottom                                       */}
                      {/* ------------------------------------------------ */}

                      <View
                        style={styles.cardBottom}
                      >
                        <View style={styles.detailBlock}>
                          <View
                            style={
                              styles.detailLabelRow
                            }
                          >
                            <HugeiconsIcon
                              icon={Coins01Icon}
                              size={14}
                              color="#94A3B8"
                            />

                            <Text
                              style={
                                styles.detailLabel
                              }
                            >
                              Contribution
                            </Text>
                          </View>

                          <Text
                            style={
                              styles.detailValue
                            }
                          >
                            {formatETB(
                              group.premium_minor
                            )}
                          </Text>
                        </View>

                        <View style={styles.detailBlock}>
                          <View
                            style={
                              styles.detailLabelRow
                            }
                          >
                            <HugeiconsIcon
                              icon={Calendar03Icon}
                              size={14}
                              color="#94A3B8"
                            />

                            <Text
                              style={
                                styles.detailLabel
                              }
                            >
                              Frequency
                            </Text>
                          </View>

                          <Text
                            style={
                              styles.detailValue
                            }
                          >
                            {frequency}
                          </Text>
                        </View>

                        <View
                          style={[
                            styles.arrowButton,
                            index % 2 === 0
                              ? styles.blueArrow
                              : styles.goldArrow,
                          ]}
                        >
                          <HugeiconsIcon
                            icon={
                              ArrowRight01Icon
                            }
                            size={17}
                            color={
                              index % 2 === 0
                                ? "#2453C5"
                                : "#C88700"
                            }
                          />
                        </View>
                      </View>
                    </LinearGradient>
                  </Pressable>
                );
              }
            )
          )}
        </View>
      </ScrollView>

      {/* ------------------------------------------------------------------ */}
      {/* Fixed Create Button                                                 */}
      {/* ------------------------------------------------------------------ */}

      <Pressable
        onPress={onCreateIddir}
        style={({ pressed }) => [
          styles.fab,
          shadow.lg,
          pressed && styles.fabPressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel="Create a new Iddir"
      >
        <HugeiconsIcon
          icon={PlusSignIcon}
          size={29}
          color="#FFFFFF"
        />
      </Pressable>
    </View>
  );
}

/* ======================================================================== */
/* Styles                                                                   */
/* ======================================================================== */

const styles = StyleSheet.create({
  /* ---------------------------------------------------------------------- */
  /* Container                                                              */
  /* ---------------------------------------------------------------------- */

  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },

  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 17,
    paddingBottom: 125,
  },

  /* ---------------------------------------------------------------------- */
  /* Loading                                                                */
  /* ---------------------------------------------------------------------- */

  loadingContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 30,
  },

  loadingIcon: {
    width: 58,
    height: 58,
    borderRadius: 20,
    backgroundColor: "#EFF6FF",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 17,
  },

  loadingTitle: {
    marginTop: 13,
    fontSize: 16,
    fontWeight: "750",
    color: "#1E293B",
  },

  loadingSubtitle: {
    marginTop: 5,
    fontSize: 12,
    color: "#94A3B8",
    textAlign: "center",
  },

  /* ---------------------------------------------------------------------- */
  /* Intro                                                                  */
  /* ---------------------------------------------------------------------- */

  intro: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 24,
  },

  introText: {
    flex: 1,
    paddingRight: 15,
  },

  eyebrow: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.2,
    color: "#94A3B8",
    marginBottom: 5,
  },

  pageTitle: {
    fontSize: 31,
    lineHeight: 37,
    fontWeight: "800",
    color: "#111827",
    letterSpacing: -0.8,
  },

  pageDescription: {
    fontSize: 12,
    lineHeight: 18,
    color: "#64748B",
    marginTop: 5,
    maxWidth: 250,
  },

  introIcon: {
    width: 61,
    height: 61,
    borderRadius: 31,
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#0F172A",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },

  /* ---------------------------------------------------------------------- */
  /* Overview                                                               */
  /* ---------------------------------------------------------------------- */

  overviewCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#F7F9FD",
    borderRadius: 21,
    borderWidth: 1,
    borderColor: "#EDF1F7",
    padding: 16,
    marginBottom: 27,
  },

  overviewMain: {
    flex: 1,
    paddingRight: 10,
  },

  overviewLabel: {
    fontSize: 11,
    fontWeight: "650",
    color: "#64748B",
    marginBottom: 3,
  },

  overviewValue: {
    fontSize: 19,
    lineHeight: 24,
    fontWeight: "800",
    color: "#111827",
  },

  overviewMeta: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 6,
  },

  metaDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#10B981",
    marginRight: 5,
  },

  overviewMetaText: {
    fontSize: 10,
    color: "#64748B",
  },

  coverageBlock: {
    alignItems: "flex-end",
    backgroundColor: "#ECFDF5",
    borderRadius: 15,
    paddingHorizontal: 11,
    paddingVertical: 9,
    minWidth: 116,
  },

  coverageIcon: {
    width: 25,
    height: 25,
    borderRadius: 9,
    backgroundColor: "#D1FAE5",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },

  coverageLabel: {
    fontSize: 9,
    color: "#059669",
    marginBottom: 2,
  },

  coverageValue: {
    fontSize: 13,
    fontWeight: "800",
    color: "#047857",
  },

  /* ---------------------------------------------------------------------- */
  /* Section                                                                */
  /* ---------------------------------------------------------------------- */

  sectionHeader: {
    marginBottom: 12,
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: "750",
    color: "#1E293B",
  },

  sectionSubtitle: {
    fontSize: 11,
    color: "#94A3B8",
    marginTop: 3,
  },

  /* ---------------------------------------------------------------------- */
  /* Filters                                                                */
  /* ---------------------------------------------------------------------- */

  filtersContainer: {
    paddingBottom: 17,
    gap: 8,
  },

  filterButton: {
    height: 38,
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 13,
    paddingRight: 7,
    borderRadius: 12,
    backgroundColor: "#F1F5F9",
    borderWidth: 1,
    borderColor: "#E8EDF3",
  },

  filterButtonActive: {
    backgroundColor: "#173B8F",
    borderColor: "#173B8F",
  },

  filterPressed: {
    opacity: 0.72,
    transform: [{ scale: 0.98 }],
  },

  filterText: {
    fontSize: 11,
    fontWeight: "650",
    color: "#64748B",
  },

  filterTextActive: {
    color: "#FFFFFF",
  },

  filterCount: {
    minWidth: 21,
    height: 21,
    borderRadius: 10.5,
    marginLeft: 7,
    paddingHorizontal: 5,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
  },

  filterCountActive: {
    backgroundColor: "rgba(255,255,255,0.18)",
  },

  filterCountText: {
    fontSize: 9,
    fontWeight: "800",
    color: "#64748B",
  },

  filterCountTextActive: {
    color: "#FFFFFF",
  },

  /* ---------------------------------------------------------------------- */
  /* List                                                                   */
  /* ---------------------------------------------------------------------- */

  listContainer: {
    gap: 0,
  },

  /* ---------------------------------------------------------------------- */
  /* Empty state                                                            */
  /* ---------------------------------------------------------------------- */

  emptyCard: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E8EDF3",
    borderRadius: 22,
    paddingHorizontal: 24,
    paddingVertical: 28,
    alignItems: "center",
    marginTop: 4,
  },

  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 20,
    backgroundColor: "#EFF6FF",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },

  emptyTitle: {
    fontSize: 16,
    fontWeight: "750",
    color: "#1E293B",
    textAlign: "center",
  },

  emptyDescription: {
    maxWidth: 285,
    fontSize: 12,
    lineHeight: 18,
    color: "#64748B",
    textAlign: "center",
    marginTop: 6,
  },

  emptyPrimaryButton: {
    height: 43,
    paddingHorizontal: 17,
    borderRadius: 13,
    backgroundColor: "#173B8F",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 18,
  },

  emptyPrimaryText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "750",
    marginLeft: 6,
  },

  retryButton: {
    height: 40,
    paddingHorizontal: 18,
    borderRadius: 12,
    backgroundColor: "#173B8F",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 18,
  },

  retryButtonText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "750",
  },

  /* ---------------------------------------------------------------------- */
  /* Group card                                                             */
  /* ---------------------------------------------------------------------- */

  groupCardContainer: {
    borderRadius: 24,
    marginBottom: 12,
    shadowColor: "#0F172A",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.035,
    shadowRadius: 12,
    elevation: 2,
  },

  cardPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.992 }],
  },

  groupCard: {
    position: "relative",
    overflow: "hidden",
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingTop: 17,
    paddingBottom: 15,
  },

  cardTop: {
    flexDirection: "row",
    alignItems: "center",
  },

  groupIconContainer: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 4,
    borderColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 11,
  },

  blueIcon: {
    backgroundColor: "#EAF1FF",
  },

  goldIcon: {
    backgroundColor: "#FFF4DE",
  },

  groupIdentity: {
    flex: 1,
    minWidth: 0,
    paddingRight: 8,
  },

  groupName: {
    fontSize: 16,
    lineHeight: 20,
    fontWeight: "750",
    color: "#111827",
    marginBottom: 7,
  },

  statusBadge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 4,
  },

  statusBadgeText: {
    fontSize: 9,
    lineHeight: 12,
    fontWeight: "750",
    marginLeft: 4,
  },

  benefitBlock: {
    alignItems: "flex-end",
    minWidth: 92,
  },

  benefitLabel: {
    fontSize: 10,
    color: "#64748B",
    marginBottom: 3,
  },

  benefitAmount: {
    fontSize: 15,
    fontWeight: "800",
    color: "#111827",
    letterSpacing: -0.2,
  },

  divider: {
    height: 1,
    backgroundColor:
      "rgba(148, 163, 184, 0.16)",
    marginTop: 16,
    marginBottom: 13,
  },

  cardBottom: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingRight: 33,
  },

  detailBlock: {
    flex: 1,
    minWidth: 0,
  },

  detailLabelRow: {
    flexDirection: "row",
    alignItems: "center",
  },

  detailLabel: {
    fontSize: 10,
    color: "#64748B",
    marginLeft: 4,
  },

  detailValue: {
    fontSize: 14,
    fontWeight: "700",
    color: "#111827",
    marginTop: 5,
  },

  arrowButton: {
    position: "absolute",
    right: 14,
    bottom: 14,
    width: 27,
    height: 27,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },

  blueArrow: {
    backgroundColor: "#EEF4FF",
  },

  goldArrow: {
    backgroundColor: "#FFF8EA",
  },

  cardWatermark: {
    position: "absolute",
    right: -43,
    bottom: -48,
    width: 155,
    height: 155,
    opacity: 0.12,
    zIndex: 0,
  },

  /* ---------------------------------------------------------------------- */
  /* Floating create button                                                 */
  /* ---------------------------------------------------------------------- */

  fab: {
    position: "absolute",
    right: 20,
    bottom: 84,
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: "#173B8F",
    alignItems: "center",
    justifyContent: "center",
  },

  fabPressed: {
    transform: [{ scale: 0.93 }],
    opacity: 0.9,
  },
});