/**
 * DEAD / superseded (no importers; claims list lives in IddirGroupDetail).
 * Kept for Phase 4 removal. Light Kinetik restyle, query unchanged.
 */
import { StyleSheet, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "../../api/client";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { EmptyState } from "../../components/kinetik/empty-state";
import { Skeleton, SkeletonGroup } from "../../components/kinetik/skeleton-sweep";
import { Timeline } from "../../components/kinetik/timeline";
import { Card, StatusPill, formatETB } from "../../components/mesob";
import { useT } from "../../i18n";

interface ClaimDetailProps {
  groupId: string;
  claimId: string;
}

interface ClaimResponse {
  data: {
    claim_id: string;
    status: string;
    settled_minor: number;
    transaction_id: string | null;
  };
}

export function ClaimDetail({ groupId, claimId }: ClaimDetailProps) {
  const t = useT();
  const { colors } = useKinetikTheme();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["claim", groupId, claimId],
    queryFn: () => apiFetch<ClaimResponse>(`/iddir/groups/${groupId}/claims/${claimId}`),
    refetchInterval: 30_000,
  });

  if (isLoading) {
    return (
      <View style={styles.cardWrap}>
        <SkeletonGroup accessibilityLabel={t("common.loading")}>
          <Skeleton height={120} radius={20} />
        </SkeletonGroup>
      </View>
    );
  }
  if (isError || !data?.data) {
    return (
      <View style={styles.cardWrap}>
        <EmptyState
          title={t("groups.loadError")}
          description={t("groups.loadErrorText")}
          action={{ label: t("groups.retry"), onPress: () => refetch() }}
        />
      </View>
    );
  }

  const c = data.data;
  const label =
    c.status === "UNDER_REVIEW" ? t("groups.underReview")
    : c.status === "APPROVED" ? t("groups.approved")
    : c.status === "REJECTED" ? t("groups.rejected")
    : c.status === "SETTLED" ? t("groups.settled")
    : c.status;
  const tone =
    c.status === "APPROVED" || c.status === "SETTLED" ? "success"
    : c.status === "REJECTED" ? "danger"
    : c.status === "UNDER_REVIEW" ? "warning"
    : "neutral";

  return (
    <Card style={styles.card}>
      <Text style={[styles.id, { color: colors.textMuted }]}>
        {t("groups.claimN", { id: `${c.claim_id?.slice(0, 8)}…` })}
      </Text>
      <View style={styles.pillRow}>
        <StatusPill label={label} tone={tone as any} />
      </View>
      <Timeline
        events={[
          {
            key: "filed",
            title: t("groups.claimFiled"),
            time: "",
            state: "done",
          },
          {
            key: "status",
            title: label,
            time: "",
            state: c.status === "SETTLED" || c.status === "REJECTED" ? "done" : "current",
          },
        ]}
      />
      {(c.settled_minor ?? 0) > 0 && (
        <Text style={[styles.settled, { color: colors.success }]}>
          {t("groups.settlement", { amount: `ETB ${formatETB(c.settled_minor)}` })}
        </Text>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  cardWrap: { margin: 16 },
  card: { margin: 16, gap: 12 },
  id: { fontSize: 13, fontWeight: "700" },
  pillRow: { flexDirection: "row" },
  settled: { fontSize: 16, fontWeight: "800" },
});
