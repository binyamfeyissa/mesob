import React, { useCallback } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import type { IqubGroupData } from "./IqubGroupDetail";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "../../api/client";
import { HugeiconsIcon } from "@hugeicons/react-native";
import {
  Add01Icon,
  ArrowRight01Icon,
  CheckmarkCircle02Icon,
  Login02Icon,
  Notification03Icon,
  Cancel01Icon,
} from "@hugeicons/core-free-icons";
import { useAuthStore } from "../../lib/authStore";
import { IqubGroupCard } from "./IqubGroupCard";

export interface IqubGroup {
  group_id: string;
  name: string;
  cycle_minor: number;
  frequency: string;
  member_limit: number;
  cycle: {
    id: string;
    number: number;
    paid: number;
    total: number;
    next_payout_member: string;
    due_date: string;
  };
}

interface Invitation {
  id: string;
  group_id?: string;
  group_name?: string;
  inviter_name?: string;
  created_at?: string;
}

interface IqubGroupListProps {
  onSelect?: (group: IqubGroupData) => void;
  onCreate?: () => void;
  onJoin?: () => void;
}

export function IqubGroupList({
  onSelect,
  onCreate,
  onJoin,
}: IqubGroupListProps) {
  const router = useRouter();
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  /* ---------------------------------------------------------------------- */
  /* Invitations                                                            */
  /* ---------------------------------------------------------------------- */

  const {
    data: invitesData,
    isLoading: invitationsLoading,
  } = useQuery({
    queryKey: ["iqub-invitations"],
    queryFn: () =>
      apiFetch<{ data: Invitation[] }>("/iqub/invitations"),
  });

  const invitations = invitesData?.data ?? [];

  const respondMutation = useMutation({
    mutationFn: async ({
      id,
      accept,
    }: {
      id: string;
      accept: boolean;
    }) => {
      await apiFetch(`/iqub/invitations/${id}/${accept ? "accept" : "reject"}`, {
        method: "POST",
      });
    },

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["iqub-invitations"],
      });

      queryClient.invalidateQueries({
        queryKey: ["iqub-groups"],
      });
    },
  });

  /* ---------------------------------------------------------------------- */
  /* Groups                                                                 */
  /* ---------------------------------------------------------------------- */

  const {
    data,
    isLoading: groupsLoading,
    isFetching: groupsFetching,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["iqub-groups"],
    queryFn: () =>
      apiFetch<{ data: IqubGroupData[] }>("/iqub/groups"),
  });

  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch])
  );

  const groups = data?.data ?? [];

  const isLoading =
    invitationsLoading || groupsLoading || (groupsFetching && groups.length === 0);

  /* ---------------------------------------------------------------------- */
  /* Actions                                                                */
  /* ---------------------------------------------------------------------- */

  const handleSelect = (item: IqubGroupData) => {
    if (onSelect) {
      onSelect(item);
      return;
    }

    router.push(
      `/(tabs)/community/iqub/${item.group_id}`
    );
  };

  const handleCreate = () => {
    if (onCreate) {
      onCreate();
    }
  };

  const handleJoin = () => {
    if (onJoin) {
      onJoin();
    }
  };

  /* ---------------------------------------------------------------------- */
  /* Group Card                                                             */
  /* ---------------------------------------------------------------------- */

  const renderGroup = ({
    item,
    index,
  }: {
    item: IqubGroupData;
    index: number;
  }) => {
    const itemWithRole = item as any;

    const isLeader =
      itemWithRole.leader_id === user?.userId ||
      itemWithRole.role === "LEADER" ||
      itemWithRole.is_leader === true;

    return (
      <IqubGroupCard
        item={item}
        index={index}
        isLeader={isLeader}
        onPress={() => handleSelect(item)}
      />
    );
  };

  /* ---------------------------------------------------------------------- */
  /* Header                                                                 */
  /* ---------------------------------------------------------------------- */

  const ListHeader = () => {
    return (
      <>
        {/* Page heading */}


        {/* Section title + Join Code */}
        <View style={styles.sectionHeader}>
          <View style={styles.sectionTitleContainer}>
            <Text style={styles.sectionTitle}>
              Your active savings groups
            </Text>

            <Text style={styles.sectionSubtitle}>
              Manage your contributions and group cycles.
            </Text>
          </View>

          {onJoin && (
            <Pressable
              onPress={handleJoin}
              style={({ pressed }) => [
                styles.joinButton,
                pressed && styles.pressed,
              ]}
            >
              <HugeiconsIcon
                icon={Login02Icon}
                size={16}
                color="#1D4ED8"
              />

              <Text style={styles.joinButtonText}>
                Join Code
              </Text>
            </Pressable>
          )}
        </View>

        {/* Invitations */}
        {invitations.length > 0 && (
          <View style={styles.invitationSection}>
            <View style={styles.invitationSectionHeader}>
              <View style={styles.invitationTitleRow}>
                <View style={styles.invitationIcon}>
                  <HugeiconsIcon
                    icon={Notification03Icon}
                    size={17}
                    color="#B45309"
                  />
                </View>

                <View>
                  <Text style={styles.invitationTitle}>
                    Pending invitations
                  </Text>

                  <Text style={styles.invitationSubtitle}>
                    {invitations.length === 1
                      ? "You have 1 group invitation"
                      : `You have ${invitations.length} group invitations`}
                  </Text>
                </View>
              </View>
            </View>

            {invitations.map((invitation) => (
              <View
                key={invitation.id}
                style={styles.invitationCard}
              >
                <View style={styles.invitationInfo}>
                  <Text style={styles.invitationGroupName}>
                    {invitation.group_name ||
                      "Iqub Group Invitation"}
                  </Text>

                  <Text style={styles.invitationDescription}>
                    {invitation.inviter_name
                      ? `${invitation.inviter_name} invited you to join this group.`
                      : "You've been invited to join an Iqub savings group."}
                  </Text>
                </View>

                <View style={styles.invitationActions}>
                  <Pressable
                    style={[
                      styles.invitationAction,
                      styles.declineButton,
                    ]}
                    onPress={() =>
                      respondMutation.mutate({
                        id: invitation.id,
                        accept: false,
                      })
                    }
                    disabled={respondMutation.isPending}
                  >
                    <HugeiconsIcon
                      icon={Cancel01Icon}
                      size={15}
                      color="#92400E"
                    />

                    <Text style={styles.declineText}>
                      Decline
                    </Text>
                  </Pressable>

                  <Pressable
                    style={[
                      styles.invitationAction,
                      styles.acceptButton,
                    ]}
                    onPress={() =>
                      respondMutation.mutate({
                        id: invitation.id,
                        accept: true,
                      })
                    }
                    disabled={respondMutation.isPending}
                  >
                    <HugeiconsIcon
                      icon={CheckmarkCircle02Icon}
                      size={15}
                      color="#FFFFFF"
                    />

                    <Text style={styles.acceptText}>
                      Accept
                    </Text>
                  </Pressable>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Group count */}
        {!isLoading && groups.length > 0 && (
          <View style={styles.groupCountRow}>
            <Text style={styles.groupCountText}>
              {groups.length === 1
                ? "1 active group"
                : `${groups.length} active groups`}
            </Text>
          </View>
        )}
      </>
    );
  };

  /* ---------------------------------------------------------------------- */
  /* Empty state                                                            */
  /* ---------------------------------------------------------------------- */

  const EmptyState = () => {
    if (isLoading) {
      return (
        <View style={styles.loadingState}>
          <ActivityIndicator
            size="small"
            color="#1D4ED8"
          />

          <Text style={styles.loadingText}>
            Loading your savings groups...
          </Text>
        </View>
      );
    }

    if (isError) {
      return (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIcon}>
            <HugeiconsIcon
              icon={Notification03Icon}
              size={24}
              color="#64748B"
            />
          </View>

          <Text style={styles.emptyTitle}>
            Couldn't load your groups
          </Text>

          <Text style={styles.emptyDescription}>
            Check your connection and try again.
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
      );
    }

    return (
      <View style={styles.emptyCard}>
        <View style={styles.emptyIcon}>
          <HugeiconsIcon
            icon={Add01Icon}
            size={25}
            color="#1D4ED8"
          />
        </View>

        <Text style={styles.emptyTitle}>
          No savings groups yet
        </Text>

        <Text style={styles.emptyDescription}>
          Create your own Iqub or join an existing group
          using a join code.
        </Text>

        <View style={styles.emptyActions}>
          {onCreate && (
            <Pressable
              style={styles.emptyPrimaryButton}
              onPress={handleCreate}
            >
              <HugeiconsIcon
                icon={Add01Icon}
                size={17}
                color="#FFFFFF"
              />

              <Text style={styles.emptyPrimaryText}>
                Create Iqub
              </Text>
            </Pressable>
          )}

          {onJoin && (
            <Pressable
              style={styles.emptySecondaryButton}
              onPress={handleJoin}
            >
              <Text style={styles.emptySecondaryText}>
                Join with Code
              </Text>

              <HugeiconsIcon
                icon={ArrowRight01Icon}
                size={17}
                color="#1D4ED8"
              />
            </Pressable>
          )}
        </View>
      </View>
    );
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.listContent}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={groupsLoading}
          onRefresh={refetch}
          tintColor="#1D4ED8"
        />
      }
    >
      <ListHeader />
      {isLoading ? (
        <View style={{ padding: 40, alignItems: "center" }}>
          <ActivityIndicator size="large" color="#1D4ED8" />
        </View>
      ) : groups.length === 0 ? (
        <EmptyState />
      ) : (
        groups.map((item: IqubGroupData, index: number) => (
          <React.Fragment key={item.group_id || index}>
            {renderGroup({ item, index })}
          </React.Fragment>
        ))
      )}
    </ScrollView>
  );
}

/* ------------------------------------------------------------------------ */
/* Styles                                                                   */
/* ------------------------------------------------------------------------ */

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },

  listContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 125,
  },

  /* Header */

  pageHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 28,
  },

  eyebrow: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.1,
    color: "#94A3B8",
    marginBottom: 5,
  },

  pageTitle: {
    fontSize: 27,
    lineHeight: 33,
    fontWeight: "800",
    color: "#111827",
    letterSpacing: -0.5,
  },

  notificationButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E8EDF3",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#0F172A",
    shadowOffset: {
      width: 0,
      height: 3,
    },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },

  notificationDot: {
    position: "absolute",
    top: -2,
    right: -1,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: "#DC2626",
    borderWidth: 2,
    borderColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },

  notificationCount: {
    color: "#FFFFFF",
    fontSize: 8,
    fontWeight: "800",
  },

  /* Section */

  sectionHeader: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    marginBottom: 15,
  },

  sectionTitleContainer: {
    flex: 1,
    paddingRight: 10,
  },

  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#334155",
  },

  sectionSubtitle: {
    fontSize: 12,
    color: "#94A3B8",
    marginTop: 4,
    lineHeight: 17,
  },

  /* Join */

  joinButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: 36,
    paddingHorizontal: 11,
    borderRadius: 11,
    backgroundColor: "#EFF6FF",
    borderWidth: 1,
    borderColor: "#DBEAFE",
  },

  joinButtonText: {
    marginLeft: 5,
    fontSize: 12,
    fontWeight: "700",
    color: "#1D4ED8",
  },

  pressed: {
    opacity: 0.7,
  },

  /* Invitations */

  invitationSection: {
    marginBottom: 19,
  },

  invitationSectionHeader: {
    marginBottom: 9,
  },

  invitationTitleRow: {
    flexDirection: "row",
    alignItems: "center",
  },

  invitationIcon: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: "#FEF3C7",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 9,
  },

  invitationTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#92400E",
  },

  invitationSubtitle: {
    fontSize: 11,
    color: "#B45309",
    marginTop: 2,
  },

  invitationCard: {
    backgroundColor: "#FFFBEB",
    borderWidth: 1,
    borderColor: "#FDE68A",
    borderRadius: 17,
    padding: 14,
    marginBottom: 9,
  },

  invitationInfo: {
    marginBottom: 12,
  },

  invitationGroupName: {
    fontSize: 14,
    fontWeight: "700",
    color: "#78350F",
  },

  invitationDescription: {
    fontSize: 12,
    lineHeight: 17,
    color: "#92400E",
    marginTop: 3,
  },

  invitationActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 8,
  },

  invitationAction: {
    height: 34,
    paddingHorizontal: 11,
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },

  declineButton: {
    backgroundColor: "#FEF3C7",
  },

  acceptButton: {
    backgroundColor: "#D97706",
  },

  declineText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#92400E",
    marginLeft: 4,
  },

  acceptText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#FFFFFF",
    marginLeft: 4,
  },

  /* Group count */

  groupCountRow: {
    marginBottom: 10,
  },

  groupCountText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#94A3B8",
  },

  /* Loading */

  loadingState: {
    alignItems: "center",
    paddingTop: 45,
  },

  loadingText: {
    marginTop: 10,
    fontSize: 13,
    color: "#64748B",
  },

  /* Empty */

  emptyCard: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E8EDF3",
    borderRadius: 22,
    padding: 25,
    alignItems: "center",
    marginTop: 10,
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
    fontSize: 17,
    fontWeight: "700",
    color: "#1E293B",
  },

  emptyDescription: {
    maxWidth: 290,
    textAlign: "center",
    fontSize: 13,
    lineHeight: 19,
    color: "#64748B",
    marginTop: 6,
  },

  retryButton: {
    marginTop: 17,
    height: 44,
    paddingHorizontal: 22,
    borderRadius: 14,
    backgroundColor: "#173B8F",
    alignItems: "center",
    justifyContent: "center",
  },

  retryButtonText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },

  emptyActions: {
    width: "100%",
    marginTop: 18,
    gap: 8,
  },

  emptyPrimaryButton: {
    height: 46,
    borderRadius: 14,
    backgroundColor: "#173B8F",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },

  emptyPrimaryText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
    marginLeft: 6,
  },

  emptySecondaryButton: {
    height: 44,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#DBEAFE",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },

  emptySecondaryText: {
    color: "#1D4ED8",
    fontSize: 13,
    fontWeight: "700",
    marginRight: 5,
  },

  /* Floating + */


});