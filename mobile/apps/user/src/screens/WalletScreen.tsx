import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HugeiconsIcon } from "@hugeicons/react-native";
import {
  Add01Icon,
  ArrowDownRight01Icon,
  ArrowRight01Icon,
  ArrowUpRight01Icon,
  Briefcase02Icon,
  Calendar03Icon,
  Coins01Icon,
  EyeIcon,
  EyeOffIcon,
  HelpCircleIcon,
  Invoice01Icon,
  Notification01Icon,
  Shield01Icon,
  SentIcon,
  UserGroupIcon,
  Wallet01Icon,
} from "@hugeicons/core-free-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "../../../../src/api/client";
import { useUnreadNotificationsCount } from "../../../../src/api/notification";
import { useAuthStore } from "../../../../src/lib/authStore";
import { useNav } from "../navigation/NavContext";
import { useRouter } from "expo-router";

/* ============================================================================
   TYPES
   ============================================================================ */

interface BalanceResponse {
  data: {
    account_id: string;
    balance_minor: number;
    currency: string;
    as_of: string;
  };
}

interface Entry {
  id: string;
  direction: "D" | "C";
  amount_minor: number;
  currency?: string;
  type?: string;
  counterparty?: string;
  created_at: string;
}

interface EntriesResponse {
  data: Entry[];
}

/* ============================================================================
   CONSTANTS
   ============================================================================ */

const BLUE = "#1267E8";
const DARK_BLUE = "#063C9F";
const NAVY = "#071A41";
const TEXT = "#0B1738";
const MUTED = "#66738F";
const LIGHT_BLUE = "#EAF3FF";
const PALE_BLUE = "#EDF5FF";
const BORDER = "#E6ECF5";
const GREEN = "#08A879";

/* ============================================================================
   HELPERS
   ============================================================================ */

function formatETB(minor: number, decimals = 2) {
  return (Number(minor || 0) / 100).toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function formatDate(iso?: string) {
  if (!iso) return "Recent";

  const date = new Date(iso);

  if (Number.isNaN(date.getTime())) {
    return "Recent";
  }

  const now = new Date();

  if (date.toDateString() === now.toDateString()) {
    return `Today, ${date.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
    })}`;
  }

  return `${date.toLocaleDateString("en-US", {
    month: "short",
  })} ${date.getDate()}, ${date.getFullYear()}`;
}

function formatCollectionDate(value?: string) {
  if (!value) return "Waiting to start";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  const now = new Date();

  const today = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  );

  const target = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate()
  );

  const diffDays = Math.round(
    (target.getTime() - today.getTime()) / 86400000
  );

  const time = date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });

  if (diffDays === 0) {
    return `Today, ${time}`;
  }

  if (diffDays === 1) {
    return `Tomorrow, ${time}`;
  }

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year:
      date.getFullYear() !== now.getFullYear()
        ? "numeric"
        : undefined,
  });
}

function getFrequency(frequency?: string) {
  if (!frequency) return "Weekly";

  return (
    frequency.charAt(0).toUpperCase() +
    frequency.slice(1).toLowerCase()
  );
}

function formatTxnTitle(
  type?: string,
  counterparty?: string,
  isCredit?: boolean
) {
  if (counterparty) return counterparty;

  switch (type) {
    case "LOAN_REPAYMENT":
      return "Loan Repayment";

    case "LOAN_DISBURSEMENT":
      return "Loan Disbursement";

    case "IQUB_CONTRIBUTION":
      return "Iqub Contribution";

    case "IDDIR_PAYMENT":
      return "Iddir Premium";

    case "CASH_IN":
      return "Agent Cash In";

    case "CASH_OUT":
      return "Agent Cash Out";

    case "MERCHANT_PAYMENT":
      return "Merchant Payment";

    case "BILL_PAYMENT":
      return "Bill Payment";

    case "TRANSFER":
      return isCredit ? "Money Received" : "Money Transfer";

    default:
      return isCredit ? "Money Received" : "Money Sent";
  }
}

function getTxnMeta(type?: string, isCredit?: boolean) {
  switch (type) {
    case "LOAN_REPAYMENT":
    case "LOAN_DISBURSEMENT":
      return {
        icon: Briefcase02Icon,
        bg: "#EAF3FF",
        color: "#1769E8",
        tag: "Loan",
      };

    case "IQUB_CONTRIBUTION":
      return {
        icon: Coins01Icon,
        bg: "#EAF3FF",
        color: "#1769E8",
        tag: "Iqub",
      };

    case "IDDIR_PAYMENT":
      return {
        icon: Shield01Icon,
        bg: "#EAF3FF",
        color: "#1769E8",
        tag: "Iddir",
      };

    case "CASH_IN":
    case "CASH_OUT":
      return {
        icon: Wallet01Icon,
        bg: "#EAF3Ff",
        color: "#1769E8",
        tag: "Agent",
      };

    case "MERCHANT_PAYMENT":
    case "BILL_PAYMENT":
      return {
        icon: Invoice01Icon,
        bg: "#EAF3FF",
        color: "#1769E8",
        tag: "Payment",
      };

    default:
      if (isCredit) {
        return {
          icon: ArrowDownRight01Icon,
          bg: "#EAF8F3",
          color: GREEN,
          tag: "Received",
        };
      }

      return {
        icon: ArrowUpRight01Icon,
        bg: "#EAF3FF",
        color: "#1769E8",
        tag: "Sent",
      };
  }
}

/* ============================================================================
   QUICK ACTION
   ============================================================================ */

function QuickAction({
  title,
  icon,
  onPress,
}: {
  title: string;
  subtitle?: string;
  icon: any;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      style={styles.quickAction}
    >
      <View style={styles.quickActionIcon}>
        <HugeiconsIcon
          icon={icon}
          size={24}
          color="#1267E8"
          strokeWidth={1.8}
        />
      </View>

      <View style={styles.quickActionText}>
        <Text style={styles.quickActionTitle}>
          {title}
        </Text>

        <HugeiconsIcon
          icon={ArrowRight01Icon}
          size={14}
          color="#4A91EF"
          strokeWidth={2.5}
        />
      </View>
    </TouchableOpacity>
  );
}

/* ============================================================================
   BALANCE CARD
   ============================================================================ */

function WalletBalanceCard({
  onAddMoney,
  onWithdraw,
}: {
  onAddMoney: () => void;
  onWithdraw: () => void;
}) {
  const { user } = useAuthStore();

  const [visible, setVisible] = useState(true);

  const { data } = useQuery<BalanceResponse>({
    queryKey: ["balance", user?.walletAccountId],
    queryFn: () =>
      apiFetch(
        `/ledger/accounts/${user?.walletAccountId}/balance`
      ),
    enabled: !!user?.walletAccountId,
    refetchInterval: 60_000,
  });

  const balanceMinor =
    data?.data?.balance_minor ?? 0;

  const formatted = formatETB(balanceMinor);

  const [whole, decimal] = formatted.split(".");

  return (
    <LinearGradient
      colors={["#1676F4", "#0B5DD1", "#0647AF"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.balanceCard}
    >
      {/* Decorative artwork */}
      <Image
        source={require("../../assets/images/girl white.png")}
        resizeMode="contain"
        pointerEvents="none"
        style={styles.balanceArtwork}
      />

      {/* subtle glow */}
      <View
        pointerEvents="none"
        style={styles.balanceGlow}
      />

      {/* Top */}
      <View style={styles.balanceTop}>
        <Text style={styles.balanceLabel}>
          TOTAL WALLET BALANCE
        </Text>

        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => setVisible((v) => !v)}
          style={styles.eyeButton}
        >
          <HugeiconsIcon
            icon={visible ? EyeIcon : EyeOffIcon}
            size={18}
            color="#FFFFFF"
            strokeWidth={1.8}
          />
        </TouchableOpacity>
      </View>

      {/* Amount */}
      <View style={styles.amountRow}>
        <View style={styles.amountLeft}>
          <Text style={styles.currencyText}>
            ETB
          </Text>

          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.72}
            style={[
              styles.balanceWhole,
              !visible && styles.balanceHidden,
            ]}
          >
            {visible ? whole : "••••••"}
          </Text>

          {visible && (
            <Text style={styles.balanceDecimal}>
              .{decimal}
            </Text>
          )}
        </View>

        <View style={styles.amountRight}>
          <HugeiconsIcon
            icon={ArrowRight01Icon}
            size={22}
            color="#FFFFFF"
            strokeWidth={1.5}
          />
        </View>
      </View>

      {/* Bottom actions */}
      <View style={styles.balanceActions}>
        <TouchableOpacity
          activeOpacity={0.86}
          onPress={onAddMoney}
          style={styles.addMoneyButton}
        >
          <HugeiconsIcon
            icon={Add01Icon}
            size={18}
            color="#114791"
            strokeWidth={2.2}
          />

          <Text style={styles.addMoneyText}>
            Add Money
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.82}
          onPress={onWithdraw}
          style={styles.withdrawButton}
        >
          <HugeiconsIcon
            icon={SentIcon}
            size={16}
            color="#FFFFFF"
            strokeWidth={1.9}
          />

          <Text style={styles.withdrawText}>
            Withdraw
          </Text>
        </TouchableOpacity>
      </View>
    </LinearGradient>
  );
}

/* ============================================================================
   GROUP CARD
   ============================================================================ */

function GroupCard({
  item,
  onPress,
}: {
  item: any;
  onPress: () => void;
}) {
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
    item?.next_collection_at;

  /*
   * Your original Iqub API uses cycle_minor for
   * the member's cycle contribution.
   */
  const contributionMinor =
    Number(
      item?.cycle_minor ??
      item?.contribution_minor ??
      item?.member_contribution_minor ??
      0
    ) || 0;

  const status = String(
    item?.status ??
    item?.group_status ??
    item?.cycle?.status ??
    "ACTIVE"
  ).toUpperCase();

  const isActive =
    status === "ACTIVE" ||
    status === "ONGOING" ||
    status === "RUNNING";

  return (
    <TouchableOpacity
      activeOpacity={0.92}
      onPress={onPress}
      style={styles.groupCardOuter}
    >
      <LinearGradient
        colors={["#0646B2", "#0A55C8", "#0D49B1"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.groupCard}
      >
        {/* Mesob watermark */}
        <Image
          source={require("../../assets/images/mesob icon for light background.png")}
          resizeMode="contain"
          pointerEvents="none"
          style={styles.groupWatermark}
        />

        <View style={styles.groupCardRow}>
          {/* Identity */}
          <View style={styles.groupBlockIdentity}>
            <View style={styles.groupIconCircle}>
              <HugeiconsIcon
                icon={UserGroupIcon}
                size={22}
                color="#FFFFFF"
                strokeWidth={1.8}
              />
            </View>

            <View style={styles.groupIdentity}>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
                style={styles.groupName}
              >
                {item?.name || "Iqub Group"}
              </Text>

              <Text style={styles.groupMeta}>
                {memberCount}{" "}
                {memberCount === 1
                  ? "Member"
                  : "Members"}
                <Text style={styles.groupDot}>
                  {"  "}•{"  "}
                </Text>
                {frequency}
              </Text>

              <View style={styles.activePill}>
                <View
                  style={[
                    styles.activeDot,
                    !isActive &&
                    styles.inactiveDot,
                  ]}
                />
                <Text style={styles.activeText}>
                  {isActive ? "Active" : "Inactive"}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.groupVerticalDivider} />

          {/* Next collection */}
          <View style={styles.groupBlockCollection}>
            <Text style={styles.groupInfoLabel}>
              Next collection
            </Text>

            <View style={{ flexDirection: "row", alignItems: "center", marginTop: 2, gap: 4 }}>
              <Text
                numberOfLines={1}
                style={styles.groupInfoValue}
              >
                {formatCollectionDate(
                  nextCollection
                )}
              </Text>
              <HugeiconsIcon
                icon={Calendar03Icon}
                size={12}
                color="rgba(255,255,255,0.72)"
                strokeWidth={1.7}
              />
            </View>
          </View>

          <View style={styles.groupVerticalDivider} />

          {/* Contribution */}
          <View style={styles.groupBlockContribution}>
            <View>
              <Text style={styles.groupInfoLabel}>
                Your Contribution
              </Text>

              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
                style={styles.contributionValue}
              >
                ETB {formatETB(contributionMinor, 0)}
              </Text>
            </View>

            <View style={styles.groupArrow}>
              <HugeiconsIcon
                icon={ArrowRight01Icon}
                size={14}
                color="#FFFFFF"
                strokeWidth={2.5}
              />
            </View>
          </View>
        </View>
      </LinearGradient>
    </TouchableOpacity>
  );
}

/* ============================================================================
   TRANSACTION LIST
   ============================================================================ */

function RecentTransactions({
  entries,
  isLoading,
  onPress,
}: {
  entries: Entry[];
  isLoading: boolean;
  onPress: (entry: Entry) => void;
}) {
  if (isLoading) {
    return (
      <View style={styles.transactionsCard}>
        {[0, 1, 2].map((item) => (
          <View
            key={item}
            style={[
              styles.transactionRow,
              item !== 2 &&
              styles.transactionDivider,
            ]}
          >
            <View style={styles.skeletonIcon} />

            <View style={styles.skeletonText}>
              <View style={styles.skeletonTitle} />
              <View style={styles.skeletonSubtitle} />
            </View>

            <View style={styles.skeletonAmount} />
          </View>
        ))}
      </View>
    );
  }

  if (entries.length === 0) {
    return (
      <View style={styles.transactionsCard}>
        <View style={styles.transactionEmpty}>
          <View style={styles.emptyWalletIcon}>
            <HugeiconsIcon
              icon={Wallet01Icon}
              size={25}
              color="#8CA0BD"
            />
          </View>

          <Text style={styles.emptyTransactionTitle}>
            No transactions yet
          </Text>

          <Text style={styles.emptyTransactionText}>
            Your recent wallet activity will
            appear here.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.transactionsCard}>
      {entries.slice(0, 3).map(
        (item, index) => {
          const isCredit =
            item.direction === "C";

          const meta = getTxnMeta(
            item.type,
            isCredit
          );

          const amount = formatETB(
            item.amount_minor,
            2
          );

          return (
            <TouchableOpacity
              key={item.id || index}
              activeOpacity={0.72}
              onPress={() => onPress(item)}
              style={[
                styles.transactionRow,
                index !==
                Math.min(entries.length, 3) - 1 &&
                styles.transactionDivider,
              ]}
            >
              {/* Icon */}
              <View
                style={[
                  styles.transactionIcon,
                  {
                    backgroundColor: "#E8F2FF",
                  },
                ]}
              >
                <HugeiconsIcon
                  icon={meta.icon}
                  size={20}
                  color={BLUE}
                  strokeWidth={1.8}
                />
              </View>

              {/* Text */}
              <View style={styles.transactionMeta}>
                <Text
                  numberOfLines={1}
                  style={styles.transactionTitle}
                >
                  {formatTxnTitle(
                    item.type,
                    item.counterparty,
                    isCredit
                  )}
                </Text>

                <Text
                  numberOfLines={1}
                  style={styles.transactionSubtitle}
                >
                  {formatDate(item.created_at)}
                  {"  "}
                  <Text style={styles.transactionDot}>
                    •
                  </Text>
                  {"  "}
                  {meta.tag}
                </Text>
              </View>

              {/* Amount */}
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}
                style={[
                  styles.transactionAmount,
                  isCredit
                    ? styles.creditAmount
                    : styles.debitAmount,
                ]}
              >
                {isCredit ? "+" : "−"}ETB{" "}
                {amount}
              </Text>
            </TouchableOpacity>
          );
        }
      )}
    </View>
  );
}

/* ============================================================================
   INVITE BANNER
   ============================================================================ */

function InviteBanner({
  onPress,
  width,
}: {
  onPress: () => void;
  width: number;
}) {
  const [invitePage, setInvitePage] = useState(0);
  const cardWidth = width - 40;

  return (
    <View style={styles.inviteOuter}>
      <ScrollView
        horizontal
        pagingEnabled={false}
        showsHorizontalScrollIndicator={false}
        snapToInterval={cardWidth + 12}
        snapToAlignment="start"
        decelerationRate="fast"
        onMomentumScrollEnd={(event) => {
          const page = Math.round(
            event.nativeEvent.contentOffset.x / (cardWidth + 12)
          );
          setInvitePage(page);
        }}
        contentContainerStyle={{ gap: 12 }}
      >
        {[0, 1, 2].map((i) => (
          <TouchableOpacity
            key={i}
            activeOpacity={0.92}
            onPress={onPress}
            style={{ width: cardWidth }}
          >
            <LinearGradient
              colors={[
                "#2624A9",
                "#3528BE",
                "#2920A1",
              ]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0.8 }}
              style={styles.inviteBanner}
            >
              {/* Decorative shapes */}
              <View pointerEvents="none" style={styles.inviteGlowOne} />
              <View pointerEvents="none" style={styles.inviteGlowTwo} />

              <View pointerEvents="none" style={styles.invitePattern}>
                <View style={styles.patternRingOne} />
                <View style={styles.patternRingTwo} />
                <View style={styles.patternRingThree} />
              </View>

              {/* Content */}
              <View style={styles.inviteContent}>
                <View style={styles.inviteTitleRow}>
                  <Text style={styles.inviteTitle}>
                    Invite a friend
                  </Text>
                  <HugeiconsIcon icon={UserGroupIcon} size={19} color="#77B4FF" strokeWidth={1.8} />
                </View>

                <Text style={styles.inviteSubtitle}>
                  Earn rewards when they join
                </Text>

                <View style={styles.inviteButton}>
                  <Text style={styles.inviteButtonText}>
                    Invite Now
                  </Text>
                  <HugeiconsIcon icon={ArrowRight01Icon} size={17} color="#FFFFFF" strokeWidth={2} />
                </View>
              </View>

              {/* Illustration built from native shapes/icons */}
              <View pointerEvents="none" style={styles.inviteIllustration}>
                <View style={styles.coin}>
                  <Text style={styles.coinText}>$</Text>
                </View>
                <View style={styles.handShapeOne} />
                <View style={styles.handShapeTwo} />
                <View style={styles.peopleBubble}>
                  <HugeiconsIcon icon={UserGroupIcon} size={30} color="#FFFFFF" strokeWidth={1.4} />
                </View>
              </View>
            </LinearGradient>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <View pointerEvents="none" style={styles.inviteDots}>
        {[0, 1, 2].map((i) => (
          <View
            key={i}
            style={i === invitePage ? styles.inviteDotActive : styles.inviteDot}
          />
        ))}
      </View>
    </View>
  );
}

/* ============================================================================
   MAIN SCREEN
   ============================================================================ */

export function WalletScreen() {
  const { user } = useAuthStore();

  const { push: pushSubScreen } = useNav();

  const router = useRouter();

  const insets = useSafeAreaInsets();

  const queryClient = useQueryClient();

  const { width } = useWindowDimensions();

  const [refreshing, setRefreshing] =
    useState(false);

  const [groupPage, setGroupPage] =
    useState(0);

  /* --------------------------------------------------------------------------
     NOTIFICATIONS
     -------------------------------------------------------------------------- */

  const { data: unreadData } =
    useUnreadNotificationsCount();

  const unreadCount =
    unreadData?.data?.count || 0;

  /* --------------------------------------------------------------------------
     GROUPS
     -------------------------------------------------------------------------- */

  const {
    data: groupData,
    isPending: groupsPending,
    refetch: refetchGroups,
    isRefetching: groupsRefetching,
  } = useQuery({
    queryKey: ["iqub-groups"],
    queryFn: () =>
      apiFetch<{ data: any[] }>(
        "/iqub/groups"
      ),
    enabled: !!user?.userId,
  });

  const groups = useMemo(
    () =>
      (groupData?.data ?? []).slice(0, 3),
    [groupData?.data]
  );

  /* --------------------------------------------------------------------------
     TRANSACTIONS
     -------------------------------------------------------------------------- */

  const accountId =
    user?.walletAccountId ?? "";

  const {
    data: entriesData,
    isPending: entriesPending,
    refetch: refetchEntries,
    isRefetching: entriesRefetching,
  } = useQuery<EntriesResponse>({
    queryKey: ["entries", accountId, 3],
    queryFn: () =>
      apiFetch(
        `/ledger/accounts/${accountId}/entries?limit=3`
      ),
    enabled: !!accountId,
  });

  const entries = useMemo(
    () =>
      (entriesData?.data ?? []).slice(0, 3),
    [entriesData?.data]
  );

  /* --------------------------------------------------------------------------
     REFRESH
     -------------------------------------------------------------------------- */

  const onRefresh = useCallback(async () => {
    setRefreshing(true);

    await Promise.all([
      refetchGroups(),

      queryClient.refetchQueries({
        queryKey: ["balance"],
      }),

      refetchEntries(),

      queryClient.refetchQueries({
        queryKey: ["notifications"],
      }),
    ]);

    setRefreshing(false);
  }, [
    refetchGroups,
    refetchEntries,
    queryClient,
  ]);

  /* --------------------------------------------------------------------------
     GROUP CARD WIDTH
     -------------------------------------------------------------------------- */

  const horizontalPadding = 24;

  const groupCardWidth =
    width - horizontalPadding * 2;

  /* --------------------------------------------------------------------------
     RENDER
     -------------------------------------------------------------------------- */

  return (
    <View style={styles.root}>
      {/* =================================================================
          FIXED HEADER
          ================================================================= */}
      <View
        style={[
          styles.fixedHeader,
          {
            paddingTop: insets.top + 12,
          },
        ]}
      >
        <View style={styles.header}>
          <View style={styles.headerIdentity}>
            <View style={styles.avatar}>
              <Image
                source={{
                  uri: "https://i.pravatar.cc/150?img=47",
                }}
                style={styles.avatarImage}
              />

              <View style={styles.onlineDot} />
            </View>

            <View style={styles.greetingBlock}>
              <Text style={styles.greeting}>
                Hello, Selam 👋
              </Text>

              <Text style={styles.greetingSub}>
                Good morning!
              </Text>
            </View>
          </View>

          <View style={styles.headerActions}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() =>
                pushSubScreen("notifications")
              }
              style={styles.headerButton}
            >
              <HugeiconsIcon
                icon={Notification01Icon}
                size={25}
                color={TEXT}
                strokeWidth={1.55}
              />

              {unreadCount > 0 && (
                <View style={styles.notificationBadge}>
                  <Text style={styles.notificationBadgeText}>
                    {unreadCount > 9
                      ? "9+"
                      : unreadCount}
                  </Text>
                </View>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() =>
                router.push("/help")
              }
              style={styles.headerButton}
            >
              <HugeiconsIcon
                icon={HelpCircleIcon}
                size={25}
                color={TEXT}
                strokeWidth={1.55}
              />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: 12,
            paddingBottom:
              insets.bottom + 34,
          },
        ]}
        showsVerticalScrollIndicator={false}
        bounces
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={BLUE}
            colors={[BLUE]}
          />
        }
      >
        {/* =================================================================
            BALANCE
            ================================================================= */}

        <View style={styles.sectionSpacingSmall}>
          <WalletBalanceCard
            onAddMoney={() =>
              pushSubScreen("merchant")
            }
            onWithdraw={() =>
              pushSubScreen("send-money")
            }
          />
        </View>

        {/* =================================================================
            QUICK ACTIONS
            ================================================================= */}

        <View style={styles.quickActions}>
          <QuickAction
            title="Iqub"
            icon={UserGroupIcon}
            onPress={() =>
              router.push("/community")
            }
          />

          <QuickAction
            title="Iddir"
            icon={Shield01Icon}
            onPress={() =>
              router.push("/community")
            }
          />

          <QuickAction
            title="Loan"
            icon={Briefcase02Icon}
            onPress={() =>
              router.push("/loans")
            }
          />
        </View>

        {/* =================================================================
            GROUPS
            ================================================================= */}

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              My Groups
            </Text>

            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() =>
                router.push("/community")
              }
            >
              <Text style={styles.seeAll}>
                See all
              </Text>
            </TouchableOpacity>
          </View>

          {groupsPending ? (
            <View style={styles.groupLoading}>
              <ActivityIndicator
                color={BLUE}
                size="small"
              />
            </View>
          ) : groups.length === 0 ? (
            <View style={styles.emptyGroups}>
              <View style={styles.emptyGroupIcon}>
                <HugeiconsIcon
                  icon={UserGroupIcon}
                  size={27}
                  color={BLUE}
                  strokeWidth={1.7}
                />
              </View>

              <Text style={styles.emptyGroupTitle}>
                No groups yet
              </Text>

              <Text style={styles.emptyGroupText}>
                Join an Iqub or community group
                to start saving together.
              </Text>

              <TouchableOpacity
                activeOpacity={0.82}
                onPress={() =>
                  router.push("/community")
                }
                style={styles.emptyGroupButton}
              >
                <Text style={styles.emptyGroupButtonText}>
                  Explore Groups
                </Text>

                <HugeiconsIcon
                  icon={ArrowRight01Icon}
                  size={16}
                  color={BLUE}
                />
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <ScrollView
                horizontal
                pagingEnabled={false} // Disable pagingEnabled to use snapToInterval correctly
                showsHorizontalScrollIndicator={false}
                snapToInterval={groupCardWidth + 12}
                snapToAlignment="start"
                decelerationRate="fast"
                onMomentumScrollEnd={(event) => {
                  const page = Math.round(
                    event.nativeEvent.contentOffset.x /
                    (groupCardWidth + 12)
                  );

                  setGroupPage(page);
                }}
                contentContainerStyle={{
                  gap: 12,
                }}
              >
                {groups.map(
                  (item: any, index: number) => (
                    <View
                      key={
                        item?.group_id ??
                        `group-${index}`
                      }
                      style={{
                        width: groupCardWidth,
                      }}
                    >
                      <GroupCard
                        item={item}
                        onPress={() =>
                          router.push(
                            "/community"
                          )
                        }
                      />
                    </View>
                  )
                )}
              </ScrollView>

              {groups.length > 1 && (
                <View style={styles.pagination}>
                  {groups.map((_, index) => (
                    <View
                      key={index}
                      style={[
                        styles.paginationDot,
                        index === groupPage &&
                        styles.paginationDotActive,
                      ]}
                    />
                  ))}
                </View>
              )}
            </>
          )}
        </View>

        {/* =================================================================
            TRANSACTIONS
            ================================================================= */}

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              Recent Transactions
            </Text>

            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() =>
                router.push(
                  "/(tabs)/transactions"
                )
              }
              style={styles.viewAllButton}
            >
              <Text style={styles.seeAll}>
                View all
              </Text>

              <View style={styles.viewAllCircle}>
                <HugeiconsIcon
                  icon={ArrowRight01Icon}
                  size={15}
                  color={BLUE}
                  strokeWidth={2}
                />
              </View>
            </TouchableOpacity>
          </View>

          <RecentTransactions
            entries={entries}
            isLoading={entriesPending}
            onPress={() =>
              router.push(
                "/(tabs)/transactions"
              )
            }
          />
        </View>

        {/* =================================================================
            INVITE
            ================================================================= */}

        <View style={styles.sectionSpacingSmall}>
          <InviteBanner
            width={width}
            onPress={() => {
              /*
               * Keep this as the UI action for now.
               * Replace with your existing referral/invite route
               * if one already exists in the app.
               */
            }}
          />
        </View>
      </ScrollView>
    </View>
  );
}

/* ============================================================================
   STYLES
   ============================================================================ */

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },

  scroll: {
    flex: 1,
  },

  scrollContent: {
    paddingHorizontal: 20,
  },

  /* ==========================================================================
     HEADER
     ========================================================================== */

  fixedHeader: {
    paddingHorizontal: 20,
    backgroundColor: "#FFFFFF",
    zIndex: 10,
    paddingBottom: 4,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },

  headerIdentity: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    minWidth: 0,
  },

  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: "#E8EEF7",
    overflow: "visible",
    marginRight: 11,
  },

  avatarImage: {
    width: "100%",
    height: "100%",
    borderRadius: 25,
  },

  onlineDot: {
    position: "absolute",
    width: 10,
    height: 10,
    borderRadius: 5,
    right: 0,
    bottom: 2,
    backgroundColor: "#27C987",
    borderWidth: 2,
    borderColor: "#FFFFFF",
  },

  greetingBlock: {
    minWidth: 0,
    flexShrink: 1,
  },

  greeting: {
    color: NAVY,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "800",
    letterSpacing: -0.5,
  },

  greetingSub: {
    color: "#72809B",
    fontSize: 11,
    lineHeight: 17,
    fontWeight: "500",
    marginTop: 1,
  },

  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    marginLeft: 10,
  },

  headerButton: {
    width: 46,
    height: 46,
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E8EDF4",
    alignItems: "center",
    justifyContent: "center",

    shadowColor: "#10264A",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.045,
    shadowRadius: 10,
    elevation: 2,
  },

  notificationBadge: {
    position: "absolute",
    top: -5,
    right: -3,
    minWidth: 21,
    height: 21,
    borderRadius: 11,
    paddingHorizontal: 5,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FF3B43",
    borderWidth: 2,
    borderColor: "#FFFFFF",
  },

  notificationBadgeText: {
    color: "#FFFFFF",
    fontSize: 9,
    fontWeight: "800",
  },

  /* ==========================================================================
     BALANCE
     ========================================================================== */

  sectionSpacingSmall: {
    marginBottom: 16,
  },

  balanceCard: {
    height: 172,
    borderRadius: 22,
    overflow: "hidden",
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 16,
    position: "relative",

    shadowColor: "#0757C8",
    shadowOffset: {
      width: 0,
      height: 11,
    },
    shadowOpacity: 0.20,
    shadowRadius: 18,
    elevation: 7,
  },

  balanceArtwork: {
    position: "absolute",
    width: 185,
    height: 185,
    right: -15,
    bottom: -20,
    opacity: 0.16,
  },

  balanceGlow: {
    position: "absolute",
    width: 180,
    height: 180,
    right: -80,
    top: -70,
    borderRadius: 90,
    backgroundColor: "rgba(255,255,255,0.09)",
  },

  balanceTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-start",
    gap: 8,
    zIndex: 2,
  },

  balanceLabel: {
    color: "#FFFFFF",
    fontSize: 9,
    lineHeight: 15,
    fontWeight: "700",
    letterSpacing: 2,
  },

  eyeButton: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },

  amountRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 10,
    marginBottom: 4,
    zIndex: 2,
    minWidth: 0,
  },

  amountLeft: {
    flexDirection: "row",
    alignItems: "baseline",
    flex: 1,
  },

  amountRight: {
    justifyContent: "center",
    alignItems: "flex-end",
    paddingLeft: 10,
  },

  currencyText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800",
    marginRight: 8,
  },

  balanceWhole: {
    color: "#FFFFFF",
    fontSize: 30,
    lineHeight: 36,
    fontWeight: "900",
    letterSpacing: -1.2,
    flexShrink: 1,
  },

  balanceDecimal: {
    color: "rgba(255,255,255,0.85)",
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "600",
    marginLeft: 1,
  },

  balanceHidden: {
    letterSpacing: 2,
    fontSize: 24,
  },

  balanceActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    marginTop: "auto",
    zIndex: 3,
  },

  addMoneyButton: {
    height: 42,
    flex: 1,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },

  addMoneyText: {
    color: "#114791",
    fontSize: 13,
    fontWeight: "800",
    marginLeft: 6,
    letterSpacing: -0.2,
  },

  withdrawButton: {
    height: 42,
    flex: 1,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.05)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },

  withdrawText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
    marginLeft: 6,
  },

  /* ==========================================================================
     QUICK ACTIONS
     ========================================================================== */

  quickActions: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 22,
  },

  quickAction: {
    flex: 1,
    minWidth: 0,
    height: 52,
    borderRadius: 16,
    backgroundColor: "#F1F6FE",
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
  },

  quickActionIcon: {
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
  },

  quickActionText: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  quickActionTitle: {
    color: "#114791",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: -0.15,
  },

  /* ==========================================================================
     SECTIONS
     ========================================================================== */

  section: {
    marginBottom: 20,
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 13,
  },

  sectionTitle: {
    color: NAVY,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "800",
    letterSpacing: -0.5,
  },

  seeAll: {
    color: BLUE,
    fontSize: 11,
    lineHeight: 17,
    fontWeight: "800",
  },

  viewAllButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },

  viewAllCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#EAF3FF",
    alignItems: "center",
    justifyContent: "center",
  },

  /* ==========================================================================
     GROUPS
     ========================================================================== */

  groupCardOuter: {
    width: "100%",
    borderRadius: 22,

    shadowColor: "#0645A9",
    shadowOffset: {
      width: 0,
      height: 6,
    },
    shadowOpacity: 0.12,
    shadowRadius: 14,
    elevation: 4,
  },



  groupCard: {
    height: 90,
    borderRadius: 22,
    overflow: "hidden",
    paddingHorizontal: 12,
    paddingVertical: 12,
    position: "relative",
    justifyContent: "center",
  },

  groupWatermark: {
    position: "absolute",
    right: -30,
    bottom: -55,
    width: 195,
    height: 195,
    opacity: 0.13,
  },

  groupCardRow: {
    flexDirection: "row",
    alignItems: "center",
    zIndex: 2,
  },

  groupBlockIdentity: {
    flexDirection: "row",
    alignItems: "center",
    flex: 2.2,
    minWidth: 0,
    paddingRight: 6,
  },

  groupIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: "#1387FF",
    backgroundColor: "rgba(15,126,240,0.32)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
  },

  groupIdentity: {
    flex: 1,
    minWidth: 0,
  },

  groupName: {
    color: "#FFFFFF",
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: "800",
    letterSpacing: -0.2,
  },

  groupMeta: {
    color: "rgba(255,255,255,0.72)",
    fontSize: 8.5,
    lineHeight: 14,
    fontWeight: "500",
    marginTop: 2,
  },

  groupDot: {
    color: "rgba(255,255,255,0.48)",
  },

  activePill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    height: 18,
    borderRadius: 9,
    backgroundColor: "#147DF3",
    paddingHorizontal: 7,
    marginTop: 4,
  },

  activeDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: "#9FD8FF",
    marginRight: 5,
  },

  inactiveDot: {
    backgroundColor: "#CBD5E1",
  },

  activeText: {
    color: "#FFFFFF",
    fontSize: 9.5,
    lineHeight: 11,
    fontWeight: "800",
  },

  groupArrow: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 6,
  },

  groupBlockCollection: {
    flex: 1.5,
    minWidth: 0,
    paddingHorizontal: 8,
    justifyContent: "center",
  },

  groupBlockContribution: {
    flex: 1.5,
    minWidth: 0,
    paddingLeft: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  groupInfoLabel: {
    color: "rgba(255,255,255,0.64)",
    fontSize: 9,
    lineHeight: 11,
    fontWeight: "500",
  },

  groupInfoValue: {
    color: "#FFFFFF",
    fontSize: 8.5,
    lineHeight: 14,
    fontWeight: "700",
  },

  contributionValue: {
    color: "#FFFFFF",
    fontSize: 9,
    lineHeight: 14,
    fontWeight: "850",
    marginTop: 2,
  },

  groupVerticalDivider: {
    width: 1,
    height: 38,
    backgroundColor: "rgba(255,255,255,0.18)",
  },

  pagination: {
    height: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },

  paginationDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#DCE4EF",
  },

  paginationDotActive: {
    width: 15,
    backgroundColor: BLUE,
  },

  groupLoading: {
    height: 157,
    borderRadius: 25,
    backgroundColor: "#F5F8FC",
    alignItems: "center",
    justifyContent: "center",
  },

  emptyGroups: {
    minHeight: 157,
    borderRadius: 25,
    backgroundColor: "#F7F9FD",
    borderWidth: 1,
    borderColor: "#E6ECF4",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 25,
  },

  emptyGroupIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "#EAF3FF",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },

  emptyGroupTitle: {
    color: NAVY,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: "800",
  },

  emptyGroupText: {
    color: MUTED,
    fontSize: 10,
    lineHeight: 17,
    textAlign: "center",
    marginTop: 3,
  },

  emptyGroupButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 10,
  },

  emptyGroupButtonText: {
    color: BLUE,
    fontSize: 10,
    fontWeight: "800",
  },

  /* ==========================================================================
     TRANSACTIONS
     ========================================================================== */

  transactionsCard: {
    paddingTop: 4,
  },

  transactionRow: {
    minHeight: 60,
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
  },

  transactionDivider: {
    borderBottomWidth: 1,
    borderBottomColor: "#EEF2F7",
  },

  transactionIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },

  transactionMeta: {
    flex: 1,
    minWidth: 0,
    marginRight: 10,
  },

  transactionTitle: {
    color: NAVY,
    fontSize: 11,
    lineHeight: 16,
    fontWeight: "750",
    letterSpacing: -0.15,
  },

  transactionSubtitle: {
    color: "#71809A",
    fontSize: 8.5,
    lineHeight: 14,
    marginTop: 2,
    fontWeight: "500",
  },

  transactionDot: {
    color: "#AAB5C5",
  },

  transactionAmount: {
    maxWidth: "38%",
    fontSize: 10.5,
    lineHeight: 16,
    fontWeight: "850",
    letterSpacing: -0.25,
  },

  creditAmount: {
    color: "#00A879",
  },

  debitAmount: {
    color: NAVY,
  },

  transactionEmpty: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 31,
    paddingHorizontal: 25,
  },

  emptyWalletIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: "#F2F6FB",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },

  emptyTransactionTitle: {
    color: NAVY,
    fontSize: 13,
    fontWeight: "800",
  },

  emptyTransactionText: {
    color: MUTED,
    fontSize: 10,
    lineHeight: 17,
    textAlign: "center",
    marginTop: 3,
  },

  /* ==========================================================================
     SKELETON
     ========================================================================== */

  skeletonIcon: {
    width: 43,
    height: 43,
    borderRadius: 22,
    backgroundColor: "#EFF3F8",
    marginRight: 12,
  },

  skeletonText: {
    flex: 1,
    gap: 8,
  },

  skeletonTitle: {
    width: "60%",
    height: 12,
    borderRadius: 5,
    backgroundColor: "#EFF3F8",
  },

  skeletonSubtitle: {
    width: "40%",
    height: 9,
    borderRadius: 4,
    backgroundColor: "#F3F6FA",
  },

  skeletonAmount: {
    width: 75,
    height: 12,
    borderRadius: 5,
    backgroundColor: "#EFF3F8",
  },

  /* ==========================================================================
     INVITE BANNER
     ========================================================================== */

  inviteOuter: {
    width: "100%",
    borderRadius: 25,

    shadowColor: "#3327A7",
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 0.13,
    shadowRadius: 15,
    elevation: 4,
    height: 130,
    marginTop: 10,
    position: "relative",
  },

  inviteBanner: {
    height: 130,
    borderRadius: 22,
    overflow: "hidden",
    position: "relative",
  },

  inviteContent: {
    paddingLeft: 20,
    paddingTop: 22,
    zIndex: 3,
  },

  inviteTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },

  inviteTitle: {
    color: "#FFFFFF",
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "850",
    letterSpacing: -0.2,
  },

  inviteSubtitle: {
    color: "rgba(255,255,255,0.84)",
    fontSize: 9.5,
    lineHeight: 16,
    fontWeight: "500",
    marginTop: 3,
  },

  inviteButton: {
    height: 38,
    borderRadius: 19,
    paddingHorizontal: 15,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.40)",
    backgroundColor: "rgba(255,255,255,0.07)",
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    marginTop: 16,
    gap: 8,
  },

  inviteButtonText: {
    color: "#FFFFFF",
    fontSize: 9.5,
    fontWeight: "800",
  },

  inviteGlowOne: {
    position: "absolute",
    width: 150,
    height: 150,
    borderRadius: 75,
    right: 12,
    top: -60,
    backgroundColor: "rgba(96,111,255,0.20)",
  },

  inviteGlowTwo: {
    position: "absolute",
    width: 100,
    height: 100,
    borderRadius: 50,
    right: 110,
    bottom: -75,
    backgroundColor: "rgba(70,128,255,0.18)",
  },

  invitePattern: {
    position: "absolute",
    right: -5,
    top: 0,
    width: 175,
    height: 150,
    opacity: 0.16,
  },

  patternRingOne: {
    position: "absolute",
    right: 22,
    top: 14,
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 2,
    borderColor: "#8D96FF",
  },

  patternRingTwo: {
    position: "absolute",
    right: 75,
    top: 65,
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 2,
    borderColor: "#8D96FF",
  },

  patternRingThree: {
    position: "absolute",
    right: -18,
    top: 82,
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2,
    borderColor: "#8D96FF",
  },

  inviteIllustration: {
    position: "absolute",
    right: 18,
    bottom: -1,
    width: 155,
    height: 145,
    zIndex: 2,
  },

  coin: {
    position: "absolute",
    width: 48,
    height: 48,
    borderRadius: 24,
    right: 43,
    top: 2,
    backgroundColor: "#F8B83E",
    borderWidth: 3,
    borderColor: "#FFD978",
    alignItems: "center",
    justifyContent: "center",

    shadowColor: "#F7B833",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.35,
    shadowRadius: 7,
    elevation: 4,
  },

  coinText: {
    color: "#C87B17",
    fontSize: 19,
    fontWeight: "900",
  },

  handShapeOne: {
    position: "absolute",
    width: 74,
    height: 40,
    right: 40,
    bottom: 25,
    borderRadius: 35,
    backgroundColor: "#7A4E39",
    transform: [
      {
        rotate: "-25deg",
      },
    ],
  },

  handShapeTwo: {
    position: "absolute",
    width: 74,
    height: 40,
    right: 0,
    bottom: 18,
    borderRadius: 35,
    backgroundColor: "#313E84",
    transform: [
      {
        rotate: "28deg",
      },
    ],
  },

  peopleBubble: {
    position: "absolute",
    right: 32,
    bottom: 45,
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: "rgba(66,81,180,0.80)",
    alignItems: "center",
    justifyContent: "center",
  },

  inviteDots: {
    position: "absolute",
    right: 15,
    bottom: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    zIndex: 4,
  },

  inviteDotActive: {
    width: 13,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#FFFFFF",
  },

  inviteDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "rgba(255,255,255,0.55)",
  },
});