/** Iqub group card — Kinetik Phase 2. Clean card, no gradient/balance-card. */
import { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { ArrowRight01Icon, Calendar03Icon, UserGroupIcon } from "@hugeicons/core-free-icons";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { AvatarStack } from "../../components/kinetik/avatar-stack";
import { Countdown } from "../../components/kinetik/countdown";
import { StatusPill, formatETB } from "../../components/mesob";
import { useT } from "../../i18n";

interface IqubGroupCardProps {
  item: any;
  index?: number;
  isLeader?: boolean;
  onPress: () => void;
}

function getContribution(item: any): number | null {
  const value =
    item?.your_contribution_minor ?? item?.yourContributionMinor ??
    item?.contribution_minor ?? item?.contributionMinor ??
    item?.my_contribution_minor ?? item?.myContributionMinor ??
    item?.cycle?.your_contribution_minor ?? item?.cycle?.contribution_minor ??
    item?.cycle?.member_contribution_minor ?? item?.cycle_minor ?? null;
  if (value === null || value === undefined || value === "") return null;
  return Number(value);
}

export function IqubGroupCard({ item, isLeader, onPress }: IqubGroupCardProps) {
  const t = useT();
  const { colors } = useKinetikTheme();
  const groupName = item?.name || t("groups.iqub");
  const memberLimit = Number(item?.member_limit) || 0;
  const memberCount =
    Number(item?.member_count ?? item?.members_count ?? item?.current_members ?? memberLimit) || 0;
  const freqKey = String(item?.frequency ?? "").toUpperCase();
  const frequency =
    freqKey === "WEEKLY" ? t("groups.weekly")
    : freqKey === "BIWEEKLY" ? t("groups.biweekly")
    : freqKey === "MONTHLY" ? t("groups.monthly")
    : freqKey === "MINUTE" ? t("groups.minute")
    : freqKey ? freqKey.charAt(0) + freqKey.slice(1).toLowerCase()
    : t("groups.weekly");
  const nextCollection =
    item?.cycle?.due_date ?? item?.next_collection ?? item?.next_collection_at ?? item?.nextCollection;
  const dueDate = nextCollection ? new Date(nextCollection) : null;
  const dueValid = dueDate && !Number.isNaN(dueDate.getTime());
  const contribution = useMemo(() => getContribution(item), [item]);
  const status = String(item?.status ?? item?.group_status ?? item?.cycle?.status ?? "active").toLowerCase();
  const isActive = status === "active" || status === "running" || status === "ongoing";
  const statusLabel = isActive ? t("groups.active") : status.charAt(0).toUpperCase() + status.slice(1);

  // AvatarStack only when the API actually sends member names.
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
      accessibilityLabel={groupName}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.topRow}>
        <View style={[styles.iconWrap, { backgroundColor: colors.azureSoft }]}>
          <HugeiconsIcon icon={UserGroupIcon} size={21} color={colors.azure} strokeWidth={1.8} />
        </View>
        <View style={styles.identity}>
          <Text numberOfLines={1} style={[styles.name, { color: colors.text }]}>{groupName}</Text>
          <Text style={[styles.meta, { color: colors.textMuted }]}>
            {memberCount} {memberCount === 1 ? t("groups.member") : t("groups.members")} · {frequency}
            {isLeader ? ` · ${t("groups.leader")}` : ""}
          </Text>
        </View>
        {people.length > 0 ? (
          <AvatarStack people={people} max={4} size={30} />
        ) : (
          <StatusPill label={statusLabel} tone={isActive ? "success" : "neutral"} />
        )}
        <HugeiconsIcon icon={ArrowRight01Icon} size={17} color={colors.textSubtle} strokeWidth={2} />
      </View>

      <View style={[styles.divider, { backgroundColor: colors.border }]} />

      <View style={styles.bottomRow}>
        <View style={styles.block}>
          <View style={styles.labelRow}>
            <HugeiconsIcon icon={Calendar03Icon} size={13} color={colors.textSubtle} strokeWidth={1.7} />
            <Text style={[styles.label, { color: colors.textMuted }]}>{t("groups.nextCollection")}</Text>
          </View>
          <Text numberOfLines={1} style={[styles.value, { color: colors.text }]}>
            {dueValid
              ? dueDate!.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
              : t("groups.waitingStart")}
          </Text>
        </View>
        <View style={[styles.vDivider, { backgroundColor: colors.border }]} />
        <View style={styles.block}>
          <Text style={[styles.label, { color: colors.textMuted }]}>{t("groups.yourContribution")}</Text>
          <Text numberOfLines={1} style={[styles.amount, { color: colors.text }]}>
            {contribution !== null ? `ETB ${formatETB(contribution, 0)}` : "—"}
          </Text>
        </View>
      </View>

      {dueValid && dueDate!.getTime() > Date.now() && (
        <View style={styles.countdown}>
          <Text style={[styles.label, { color: colors.textMuted }]}>{t("groups.nextDue")}</Text>
          <Countdown
            to={dueDate!}
            labels={{
              days: t("countdown.days"),
              hours: t("countdown.hours"),
              minutes: t("countdown.minutes"),
              seconds: t("countdown.seconds"),
            }}
            liveLabel={t("countdown.dueNow")}
          />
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
  value: { fontSize: 14, fontWeight: "700" },
  amount: { fontSize: 16, fontWeight: "800" },
  vDivider: { width: 1, alignSelf: "stretch", marginHorizontal: 14 },
  countdown: { marginTop: 14, gap: 6, alignItems: "flex-start" },
});
