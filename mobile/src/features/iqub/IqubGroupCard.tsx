/**
 * Iqub group card — Agenda-style (see AgendaGroupCard, adapted from
 * Kinetik UI Agenda Card, MIT). Date panel = next collection; amount =
 * your contribution; members = real names only, else the real count.
 */
import { useMemo } from "react";
import { UserGroupIcon } from "@hugeicons/core-free-icons";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { AgendaGroupCard } from "../groups/AgendaGroupCard";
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
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export function IqubGroupCard({ item, index = 0, isLeader, onPress }: IqubGroupCardProps) {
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
  const dueValid = dueDate && !Number.isNaN(dueDate.getTime()) ? dueDate : null;
  const contribution = useMemo(() => getContribution(item), [item]);
  const status = String(item?.status ?? item?.group_status ?? item?.cycle?.status ?? "active").toLowerCase();
  const isActive = status === "active" || status === "running" || status === "ongoing";
  const statusLabel = isActive ? t("groups.active") : status.charAt(0).toUpperCase() + status.slice(1);

  // Avatar Stack only when the API actually sends member names.
  const people = Array.isArray(item?.members)
    ? item.members
        .filter((m: any) => m && (m.name || m.full_name))
        .map((m: any, i: number) => ({
          id: String(m.user_id ?? m.id ?? i),
          name: String(m.name ?? m.full_name),
        }))
    : [];

  const paid = Number(item?.cycle?.paid);
  const total = Number(item?.cycle?.total);
  const extraText =
    Number.isFinite(paid) && Number.isFinite(total) && total > 0
      ? t("money.homePaidOf", { paid, total })
      : undefined;

  return (
    <AgendaGroupCard
      name={groupName}
      kindLabel={t("activity.iqub")}
      kindIcon={UserGroupIcon}
      accent={colors.azure}
      accentSoft={colors.azureSoft}
      statusLabel={statusLabel}
      statusTone={isActive ? "success" : "neutral"}
      dateLabel={t("groups.nextCollection")}
      date={dueValid}
      dateFallback={t("groups.waitingStart")}
      amountMinor={contribution}
      amountLabel={t("groups.yourContribution")}
      meta={`${memberCount} ${memberCount === 1 ? t("groups.member") : t("groups.members")} · ${frequency}${isLeader ? ` · ${t("groups.leader")}` : ""}`}
      people={people}
      extraText={extraText}
      index={index}
      onPress={onPress}
    />
  );
}
