/** Iddir group card — reimagination. AvatarStack, status, premium, benefit. */
import { Pressable, StyleSheet, Text, View } from "react-native";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { ArrowRight01Icon, Shield01Icon } from "@hugeicons/core-free-icons";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { AvatarStack } from "../../components/kinetik/avatar-stack";
import { StatusPill, formatETB } from "../../components/mesob";
import { useT } from "../../i18n";

interface IddirGroupCardProps {
  item: any;
  index?: number;
  isLeader?: boolean;
  onPress: () => void;
  onPayPremium?: () => void;
  onFileClaim?: () => void;
}

export function IddirGroupCard({ item, isLeader, onPress, onPayPremium, onFileClaim }: IddirGroupCardProps) {
  const t = useT();
  const { colors } = useKinetikTheme();
  const freqKey = String(item?.frequency ?? "").toUpperCase();
  const frequency =
    freqKey === "WEEKLY" ? t("groups.weekly")
    : freqKey === "MONTHLY" ? t("groups.monthly")
    : freqKey === "QUARTERLY" ? t("groups.quarterly")
    : freqKey ? freqKey.charAt(0) + freqKey.slice(1).toLowerCase()
    : t("groups.monthly");
  const coverage = String(item?.coverage_status ?? "");
  const statusLabel =
    coverage === "ACTIVE" ? t("groups.coverageActive")
    : coverage === "PAYMENT_DUE" ? t("groups.paymentDue")
    : coverage === "LAPSED" ? t("groups.lapsed")
    : coverage === "FACILITATOR" ? t("groups.facilitator")
    : coverage || t("groups.unknown");
  const tone =
    coverage === "ACTIVE" || coverage === "FACILITATOR" ? "success"
    : coverage === "PAYMENT_DUE" ? "warning"
    : coverage === "LAPSED" ? "danger"
    : "neutral";
  const memberCount = Number(item?.total_members ?? item?.member_count ?? item?.members_count ?? 0) || 0;

  // AvatarStack only when the API actually sends member names.
  const people = Array.isArray(item?.members)
    ? item.members
        .filter((m: any) => m && (m.name || m.full_name))
        .map((m: any, i: number) => ({
          id: String(m.user_id ?? m.id ?? i),
          name: String(m.name ?? m.full_name),
        }))
    : [];

  // Next premium date only if the API sends one — never invented.
  const rawNext = item?.next_premium_at ?? item?.next_due_at ?? item?.next_due_date;
  const nextDate = rawNext ? new Date(rawNext) : null;
  const nextValid = nextDate && !Number.isNaN(nextDate.getTime());

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={item?.name || t("groups.iddir")}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.topRow}>
        <View style={[styles.iconWrap, { backgroundColor: "rgba(255, 200, 87, 0.16)" }]}>
          <HugeiconsIcon icon={Shield01Icon} size={21} color={colors.warning} strokeWidth={1.8} />
        </View>
        <View style={styles.identity}>
          <Text numberOfLines={1} style={[styles.name, { color: colors.text }]}>
            {item?.name || t("groups.iddir")}
          </Text>
          <Text style={[styles.meta, { color: colors.textMuted }]}>
            {memberCount > 0 ? `${memberCount} ${t("groups.members")} · ` : ""}
            {frequency}
            {isLeader ? ` · ${t("groups.leader")}` : ""}
          </Text>
        </View>
        <StatusPill label={statusLabel} tone={tone as any} />
        <HugeiconsIcon icon={ArrowRight01Icon} size={17} color={colors.textSubtle} strokeWidth={2} />
      </View>

      {people.length > 0 && (
        <View style={styles.peopleRow}>
          <AvatarStack people={people} max={5} size={30} />
        </View>
      )}

      <View style={[styles.divider, { backgroundColor: colors.border }]} />

      <View style={styles.bottomRow}>
        <View style={styles.block}>
          <Text style={[styles.label, { color: colors.textMuted }]}>{t("groups.premium")}</Text>
          <Text style={[styles.amount, { color: colors.text }]}>
            ETB {formatETB(Number(item?.premium_minor) || 0, 0)}
          </Text>
        </View>
        <View style={[styles.vDivider, { backgroundColor: colors.border }]} />
        <View style={styles.block}>
          <Text style={[styles.label, { color: colors.textMuted }]}>
            {nextValid ? t("groups.nextDue") : t("groups.benefitPayout")}
          </Text>
          <Text numberOfLines={1} style={[styles.amount, { color: colors.text }]}>
            {nextValid
              ? nextDate!.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
              : `ETB ${formatETB(Number(item?.benefit_minor) || 0, 0)}`}
          </Text>
        </View>
      </View>

      {(onPayPremium || onFileClaim) && (
        <View style={styles.actions}>
          {onPayPremium && (
            <Pressable
              onPress={onPayPremium}
              accessibilityRole="button"
              style={[styles.actionBtn, { backgroundColor: colors.azure }]}
            >
              <Text style={[styles.actionText, { color: colors.onAzure }]}>{t("groups.payPremium")}</Text>
            </Pressable>
          )}
          {onFileClaim && (
            <Pressable
              onPress={onFileClaim}
              accessibilityRole="button"
              style={[styles.actionBtn, { backgroundColor: colors.surfaceSunken, borderColor: colors.border, borderWidth: 1 }]}
            >
              <Text style={[styles.actionText, { color: colors.text }]}>{t("groups.fileClaim")}</Text>
            </Pressable>
          )}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, borderWidth: 1, padding: 16 },
  pressed: { opacity: 0.92, transform: [{ scale: 0.99 }] },
  topRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  iconWrap: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  identity: { flex: 1, gap: 2 },
  name: { fontSize: 16, fontWeight: "800", letterSpacing: -0.3 },
  meta: { fontSize: 12.5 },
  peopleRow: { marginTop: 12 },
  divider: { height: 1, marginVertical: 14 },
  bottomRow: { flexDirection: "row", alignItems: "center" },
  block: { flex: 1, gap: 3 },
  label: { fontSize: 11.5, fontWeight: "700" },
  amount: { fontSize: 16, fontWeight: "800" },
  vDivider: { width: 1, alignSelf: "stretch", marginHorizontal: 14 },
  actions: { flexDirection: "row", gap: 10, marginTop: 14 },
  actionBtn: { flex: 1, minHeight: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  actionText: { fontSize: 13.5, fontWeight: "800" },
});
