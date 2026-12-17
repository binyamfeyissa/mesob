/** Iddir group card — Kinetik Phase 2. Clean card on theme tokens. */
import { Pressable, StyleSheet, Text, View } from "react-native";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { ArrowRight01Icon, Calendar03Icon, Coins01Icon, Shield01Icon } from "@hugeicons/core-free-icons";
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

  const people = Array.isArray(item?.members)
    ? item.members
        .filter((m: any) => m && (m.name || m.full_name))
        .map((m: any, i: number) => ({
          id: String(m.user_id ?? m.id ?? i),
          name: String(m.name ?? m.full_name),
        }))
    : [];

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
        <View style={[styles.iconWrap, { backgroundColor: colors.azureSoft }]}>
          <HugeiconsIcon icon={Shield01Icon} size={21} color={colors.azure} strokeWidth={1.8} />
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
        {people.length > 0 ? (
          <AvatarStack people={people} max={4} size={30} />
        ) : (
          <StatusPill label={statusLabel} tone={tone as any} />
        )}
        <HugeiconsIcon icon={ArrowRight01Icon} size={17} color={colors.textSubtle} strokeWidth={2} />
      </View>

      <View style={[styles.divider, { backgroundColor: colors.border }]} />

      <View style={styles.bottomRow}>
        <View style={styles.block}>
          <View style={styles.labelRow}>
            <HugeiconsIcon icon={Coins01Icon} size={13} color={colors.textSubtle} strokeWidth={1.7} />
            <Text style={[styles.label, { color: colors.textMuted }]}>{t("groups.contribution")}</Text>
          </View>
          <Text style={[styles.amount, { color: colors.text }]}>
            ETB {formatETB(Number(item?.premium_minor) || 0, 0)}
          </Text>
        </View>
        <View style={[styles.vDivider, { backgroundColor: colors.border }]} />
        <View style={styles.block}>
          <View style={styles.labelRow}>
            <HugeiconsIcon icon={Calendar03Icon} size={13} color={colors.textSubtle} strokeWidth={1.7} />
            <Text style={[styles.label, { color: colors.textMuted }]}>{t("groups.benefitPayout")}</Text>
          </View>
          <Text style={[styles.amount, { color: colors.text }]}>
            ETB {formatETB(Number(item?.benefit_minor) || 0, 0)}
          </Text>
        </View>
      </View>

      {(onPayPremium || onFileClaim) && (
        <View style={styles.actions}>
          {onPayPremium && (
            <Pressable
              onPress={onPayPremium}
              accessibilityRole="button"
              style={[styles.actionBtn, { backgroundColor: colors.ember }]}
            >
              <Text style={[styles.actionText, { color: colors.onEmber }]}>{t("groups.payPremium")}</Text>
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
  card: { borderRadius: 20, borderWidth: 1, padding: 16, marginBottom: 14 },
  pressed: { opacity: 0.92, transform: [{ scale: 0.99 }] },
  topRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  iconWrap: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  identity: { flex: 1, gap: 2 },
  name: { fontSize: 16, fontWeight: "800", letterSpacing: -0.3 },
  meta: { fontSize: 12.5 },
  divider: { height: 1, marginVertical: 14 },
  bottomRow: { flexDirection: "row", alignItems: "center" },
  block: { flex: 1, gap: 3 },
  labelRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  label: { fontSize: 11.5, fontWeight: "700" },
  amount: { fontSize: 16, fontWeight: "800" },
  vDivider: { width: 1, alignSelf: "stretch", marginHorizontal: 14 },
  actions: { flexDirection: "row", gap: 10, marginTop: 14 },
  actionBtn: { flex: 1, minHeight: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  actionText: { fontSize: 13.5, fontWeight: "800" },
});
