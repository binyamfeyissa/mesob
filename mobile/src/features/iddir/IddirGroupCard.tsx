/**
 * Iddir group card — exact Kinetik Agenda Card, yellow gradient (see
 * AgendaGroupCard). Panel amount = pool payout: the benefit/coverage
 * payout the API sends (benefit_minor), never an invented figure.
 */
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { AgendaGroupCard } from "../groups/AgendaGroupCard";
import { useT } from "../../i18n";

interface IddirGroupCardProps {
  item: any;
  index?: number;
  isLeader?: boolean;
  onPress: () => void;
  onPayPremium?: () => void;
  onFileClaim?: () => void;
}

export function IddirGroupCard({ item, index = 0, isLeader, onPress, onPayPremium, onFileClaim }: IddirGroupCardProps) {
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

  // Next premium date only if the API sends one — never invented.
  const rawNext = item?.next_premium_at ?? item?.next_due_at ?? item?.next_due_date;
  const nextDate = rawNext ? new Date(rawNext) : null;
  const nextValid = nextDate && !Number.isNaN(nextDate.getTime()) ? nextDate : null;
  const benefitMinor = Number(item?.benefit_minor) || 0;

  const footer = onPayPremium || onFileClaim ? (
    <View style={styles.actions}>
      {onPayPremium && (
        <Pressable
          onPress={onPayPremium}
          accessibilityRole="button"
          accessibilityLabel={t("groups.payPremium")}
          style={[styles.actionBtn, { backgroundColor: colors.azure }]}
        >
          <Text style={[styles.actionText, { color: colors.onAzure }]}>{t("groups.payPremium")}</Text>
        </Pressable>
      )}
      {onFileClaim && (
        <Pressable
          onPress={onFileClaim}
          accessibilityRole="button"
          accessibilityLabel={t("groups.fileClaim")}
          style={[styles.actionBtn, { backgroundColor: colors.surfaceSunken, borderColor: colors.border, borderWidth: 1 }]}
        >
          <Text style={[styles.actionText, { color: colors.text }]}>{t("groups.fileClaim")}</Text>
        </Pressable>
      )}
    </View>
  ) : undefined;

  const nextSubtitle = nextValid
    ? nextValid.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
    : t("groups.waitingStart");

  return (
    <AgendaGroupCard
      name={item?.name || t("groups.iddir")}
      kindLabel={t("activity.iddir")}
      variant="yellow"
      statusLabel={statusLabel}
      statusTone={tone as "success" | "warning" | "danger" | "neutral"}
      amountMinor={benefitMinor > 0 ? benefitMinor : null}
      amountLabel={t("groups.poolPayout")}
      metaTitle={memberCount > 0 ? `${memberCount} ${memberCount === 1 ? t("groups.member") : t("groups.members")}` : frequency}
      metaSubtitle={`${frequency} ${t("groups.cycle")}${isLeader ? ` · ${t("groups.leader")}` : ""}`}
      nextTitle={t("groups.nextCollection")}
      nextSubtitle={nextSubtitle}
      footer={footer}
      index={index}
      onPress={onPress}
    />
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: "row", gap: 10 },
  actionBtn: { flex: 1, minHeight: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  actionText: { fontSize: 13.5, fontWeight: "800" },
});
