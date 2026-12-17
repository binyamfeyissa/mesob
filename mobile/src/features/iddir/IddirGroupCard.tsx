/**
 * Iddir group card — Agenda-style (see AgendaGroupCard, adapted from
 * Kinetik UI Agenda Card, MIT). Date panel = next premium date when the
 * API sends one, else the benefit payout (never an invented date);
 * amount = premium; members = real names only, else the real count.
 */
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Shield01Icon } from "@hugeicons/core-free-icons";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { AgendaGroupCard } from "../groups/AgendaGroupCard";
import { formatETB } from "../../components/mesob";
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

  // Avatar Stack only when the API actually sends member names.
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

  return (
    <AgendaGroupCard
      name={item?.name || t("groups.iddir")}
      kindLabel={t("activity.iddir")}
      kindIcon={Shield01Icon}
      accent={colors.warning}
      accentSoft="rgba(255, 200, 87, 0.16)"
      statusLabel={statusLabel}
      statusTone={tone as "success" | "warning" | "danger" | "neutral"}
      dateLabel={nextValid ? t("groups.nextDue") : t("groups.benefitPayout")}
      date={nextValid}
      dateFallback={benefitMinor > 0 ? `ETB ${formatETB(benefitMinor, 0)}` : frequency}
      amountMinor={Number(item?.premium_minor) || 0}
      amountLabel={t("groups.premium")}
      meta={`${memberCount > 0 ? `${memberCount} ${t("groups.members")} · ` : ""}${frequency}${isLeader ? ` · ${t("groups.leader")}` : ""}`}
      people={people}
      extraText={nextValid && benefitMinor > 0
        ? `${t("groups.benefitPayout")} · ETB ${formatETB(benefitMinor, 0)}`
        : undefined}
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
