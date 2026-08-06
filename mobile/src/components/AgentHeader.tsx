import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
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

export function AgentHeader({ title, subtitle, showBack = false, transparent = false }: AgentHeaderProps) {
  const { user } = useAuthStore();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.container, transparent && styles.transparentContainer, { paddingTop: insets.top + spacing.md }]}>
      <View style={styles.topBar}>
        {showBack ? (
          <TouchableOpacity style={styles.iconBtn} onPress={() => router.back()} accessibilityRole="button">
            <HugeiconsIcon icon={ArrowLeft01Icon} size={20} color={colors.textInverse} strokeWidth={1.8} />
          </TouchableOpacity>
        ) : (
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarText}>{initials(user?.msisdn ?? "")}</Text>
          </View>
        )}

        <View style={styles.topBarCenter}>
          {title && <Text style={styles.greeting}>{title}</Text>}
          {subtitle && <Text style={styles.msisdn}>{subtitle}</Text>}
        </View>

        <View style={styles.topBarActions}>
          <TouchableOpacity style={styles.iconBtn} accessibilityRole="button">
            <HugeiconsIcon icon={Notification01Icon} size={20} color={colors.textInverse} strokeWidth={1.8} />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.primaryDark,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    paddingBottom: spacing.xl,
    ...shadow.md,
  },
  transparentContainer: {
    backgroundColor: "transparent",
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    paddingBottom: 0,
    shadowColor: "transparent",
    elevation: 0,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  avatarCircle: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: colors.surface,
    alignItems: "center", justifyContent: "center",
    ...shadow.card,
  },
  avatarText: { fontSize: 16, fontWeight: "700", color: colors.primaryDark },
  topBarCenter: { flex: 1, alignItems: "flex-start" },
  greeting: { fontSize: 18, fontWeight: "700", color: colors.textMutedInverse },
  msisdn: { fontSize: 13, color: colors.textMutedInverse, marginTop: 2 },
  topBarActions: { flexDirection: "row", gap: spacing.sm },
  iconBtn: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.15)", alignItems: "center", justifyContent: "center",
  },
});
