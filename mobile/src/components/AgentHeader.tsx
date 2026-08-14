import { View, Text, TouchableOpacity, StyleSheet, Image } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { Notification01Icon, ArrowLeft01Icon } from "@hugeicons/core-free-icons";
import { useRouter } from "expo-router";
import { useAuthStore } from "../lib/authStore";
import { colors, spacing, shadow } from "../theme/tokens";

interface AgentHeaderProps {
  title?: string;
  subtitle?: string;
  showBack?: boolean;
  transparent?: boolean;
}

function initials(msisdn: string) {
  return msisdn ? msisdn.slice(-2) : "AG";
}

import { useUnreadNotificationsCount } from "../api/notification";

export function AgentHeader({ title, subtitle, showBack = false, transparent = false }: AgentHeaderProps) {
  const { user } = useAuthStore();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  
  const { data: unreadData } = useUnreadNotificationsCount();
  const unreadCount = unreadData?.data?.count || 0;

  const textColor = transparent ? "#FFFFFF" : "#111827";
  const subtextColor = transparent ? "rgba(255, 255, 255, 0.75)" : "#64748B";

  return (
    <View style={[styles.container, transparent && styles.transparentContainer, { paddingTop: insets.top + 12 }]}>
      <View style={styles.topBar}>
        {showBack ? (
          <TouchableOpacity
            style={[styles.iconBtn, !transparent && styles.iconBtnLight]}
            onPress={() => router.back()}
            accessibilityRole="button"
          >
            <HugeiconsIcon icon={ArrowLeft01Icon} size={20} color={textColor} strokeWidth={2} />
          </TouchableOpacity>
        ) : (
          <View style={[styles.avatarCircle, !transparent && styles.avatarCircleLight]}>
            <Text style={[styles.avatarText, !transparent && styles.avatarTextLight]}>
              {initials(user?.msisdn ?? "")}
            </Text>
          </View>
        )}

        <View style={styles.topBarCenter}>
          {title && <Text style={[styles.greeting, { color: textColor }]}>{title}</Text>}
          {subtitle && <Text style={[styles.msisdn, { color: subtextColor }]}>{subtitle}</Text>}
        </View>

        <View style={styles.topBarActions}>
          <TouchableOpacity
            style={[styles.iconBtn, !transparent && styles.iconBtnLight]}
            accessibilityRole="button"
            onPress={() => router.push("/notifications")}
          >
            <HugeiconsIcon icon={Notification01Icon} size={20} color={textColor} strokeWidth={1.8} />
            {unreadCount > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{unreadCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: "#F9FAFC",
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(0,0,0,0.06)",
  },
  transparentContainer: {
    backgroundColor: "transparent",
    borderBottomWidth: 0,
    paddingBottom: 0,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    gap: 14,
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarCircleLight: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  avatarText: { fontSize: 15, fontWeight: "800", color: "#FFFFFF" },
  avatarTextLight: { color: colors.primary },
  topBarCenter: { flex: 1, alignItems: "flex-start" },
  greeting: { fontSize: 18, fontWeight: "800", letterSpacing: -0.3 },
  msisdn: { fontSize: 12, marginTop: 1 },
  topBarActions: { flexDirection: "row", gap: spacing.sm },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  iconBtnLight: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  badge: {
    position: "absolute",
    top: -4,
    right: -4,
    backgroundColor: "#EF4444",
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: {
    color: "#fff",
    fontSize: 10,
    fontWeight: "bold",
    paddingHorizontal: 4,
  },
});
