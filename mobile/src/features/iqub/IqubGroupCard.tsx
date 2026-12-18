/**
 * Iqub group card — exact Kinetik Agenda Card (see AgendaGroupCard).
 * Panel amount = pool payout: contribution x seats (member limit, else
 * current members) minus the 1% platform cut, same rule as create.
 */
import { useMemo } from "react";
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

  // Pool payout the winner receives: contribution x seats, minus the
  // 1% platform cut — identical maths to the create-group TipBubble.
  const seats = memberLimit > 0 ? memberLimit : memberCount;
  const poolMinor = contribution != null && seats > 0 ? contribution * seats : null;
  const payoutMinor = poolMinor != null ? poolMinor - Math.round(poolMinor * 0.01) : null;
  const nextSubtitle = dueValid
    ? dueValid.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
    : t("groups.waitingStart");

  return (
    <AgendaGroupCard
      name={groupName}
      kindLabel={t("activity.iqub")}
      variant="blue"
      statusLabel={statusLabel}
      statusTone={isActive ? "success" : "neutral"}
      amountMinor={payoutMinor}
      amountLabel={t("groups.poolPayout")}
      metaTitle={`${memberCount} ${memberCount === 1 ? t("groups.member") : t("groups.members")}`}
      metaSubtitle={`${freqKey === "MINUTE" ? frequency : `${frequency} ${t("groups.cycle")}`}${isLeader ? ` · ${t("groups.leader")}` : ""}`}
      nextTitle={t("groups.nextCollection")}
      nextSubtitle={nextSubtitle}
      index={index}
      onPress={onPress}
    />
  );
}
