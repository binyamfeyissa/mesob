/**
 * Create Iqub — full Question Deck reimagination.
 * Every question lives inside the deck card: name, SeatPicker member count,
 * typed MoneyField amount, ChoiceCards frequency and payout order, agent
 * will-contribute, and the review card. No X button, no duplicate header
 * or step dots — one back button, deck dashes, StatusButton footer with
 * clearance above the tab bar. Confetti on real success.
 * Payload unchanged: {name, cycle_minor, frequency, member_limit,
 * payout_order, will_contribute}. The API has no start-date field, so no
 * calendar question is faked here.
 */
import { useEffect, useRef, useState } from "react";
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import * as Clipboard from "expo-clipboard";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { InformationCircleIcon } from "@hugeicons/core-free-icons";
import { apiFetch } from "../../api/client";
import { useAuthStore } from "../../lib/authStore";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { ChoiceCards } from "../../components/kinetik/choice-cards";
import { ConfettiBurst } from "../../components/kinetik/confetti-burst";
import { CopyChip } from "../../components/kinetik/copy-chip";
import { MoneyField } from "../../components/kinetik/money-field";
import { SeatPicker } from "../../components/kinetik/seat-picker";
import { StatusButton, type ButtonStatus } from "../../components/kinetik/status-button";
import { TipBubble } from "../../components/kinetik/tip-bubble";
import { PageHeader, StatusPill, TAB_BAR_CLEARANCE, formatETB, useToast } from "../../components/mesob";
import { useT } from "../../i18n";
import { DeckReviewRow, DeckShell } from "./deck-shell";

interface CreateIqubPayload {
  name: string;
  cycle_minor: number;
  frequency: "MINUTE" | "WEEKLY" | "BIWEEKLY" | "MONTHLY";
  member_limit: number;
  payout_order: "SEQUENTIAL" | "RANDOM";
  will_contribute?: boolean;
}

async function createIqubGroup(payload: CreateIqubPayload): Promise<unknown> {
  return apiFetch("/iqub/groups", { method: "POST", body: JSON.stringify(payload) });
}

interface Props {
  onDone: (groupId?: string) => void;
}

const MAX_SEATS = 24;

export function CreateIqubForm({ onDone }: Props) {
  const t = useT();
  const toast = useToast();
  const { colors } = useKinetikTheme();
  const insets = useSafeAreaInsets();
  const isAgent = useAuthStore((s) => s.user?.role === "AGENT");
  // Deck cards: 1 name, 2 seats, 3 amount, 4 frequency, 5 payout order,
  // 6 agent will-contribute (agent only), last review.
  const TOTAL = isAgent ? 7 : 6;
  const reviewStep = TOTAL;
  const willStep = isAgent ? 6 : -1;

  const [step, setStep] = useState(1);
  const [name, setName] = useState("");
  const [memberLimit, setMemberLimit] = useState(10);
  const [amountMinor, setAmountMinor] = useState(0);
  const [frequency, setFrequency] = useState<CreateIqubPayload["frequency"]>("MONTHLY");
  const [payoutOrder, setPayoutOrder] = useState<CreateIqubPayload["payout_order"]>("SEQUENTIAL");
  const [willContribute, setWillContribute] = useState(true);
  const [status, setStatus] = useState<ButtonStatus>("idle");
  const [createdId, setCreatedId] = useState("");
  const [burst, setBurst] = useState(0);
  const [kbVisible, setKbVisible] = useState(false);
  const [poolTipOpen, setPoolTipOpen] = useState(true);
  useEffect(() => {
    const show = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow",
      () => setKbVisible(true)
    );
    const hide = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide",
      () => setKbVisible(false)
    );
    return () => { show.remove(); hide.remove(); };
  }, []);
  const navTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const navigated = useRef(false);
  useEffect(() => () => {
    if (navTimer.current) clearTimeout(navTimer.current);
  }, []);
  const goCreated = (groupId: string) => {
    if (navigated.current) return;
    navigated.current = true;
    if (navTimer.current) clearTimeout(navTimer.current);
    onDone(groupId || undefined);
  };

  const queryClient = useQueryClient();

  const { mutate, isPending } = useMutation({
    mutationFn: createIqubGroup,
    onSuccess: async (res: any) => {
      queryClient.invalidateQueries({ queryKey: ["iqub-groups"] });
      let groupId =
        res?.data?.group_id || res?.group_id || res?.data?.id || res?.id || "";
      if (!groupId) {
        // Honest fallback: the create response carried no id, so find the
        // group we just made in the refreshed list (same name/amount/seats,
        // last match wins). No match -> Done falls back to the list.
        try {
          const list = await apiFetch<{ data: any[] }>("/iqub/groups");
          const matches = (list?.data ?? []).filter(
            (g) =>
              g?.name === name.trim() &&
              Number(g?.cycle_minor) === amountMinor &&
              Number(g?.member_limit) === memberLimit
          );
          groupId = matches[matches.length - 1]?.group_id || "";
        } catch {
          groupId = "";
        }
      }
      setCreatedId(groupId);
      setStatus("success");
      setBurst((b) => b + 1);
      toast.show({ title: t("groups.success"), description: t("groups.createdIqub", { name }), tone: "success" });
      // Confetti first, then straight to the new group's detail screen.
      if (groupId) {
        navTimer.current = setTimeout(() => goCreated(groupId), 1300);
      }
    },
    onError: (e: any) => {
      setStatus("error");
      toast.show({
        title: t("groups.failed"),
        description: e?.message ?? t("groups.createIqubFailed"),
        tone: "danger",
      });
    },
  });

  const submit = () => {
    setStatus("loading");
    mutate({
      name: name.trim(),
      cycle_minor: amountMinor,
      frequency,
      member_limit: memberLimit,
      payout_order: payoutOrder,
      will_contribute: willContribute,
    });
  };

  const handleNext = () => {
    if (step === 1 && !name.trim()) {
      toast.show({ title: t("groups.required"), description: t("groups.nameRequired"), tone: "warning" });
      return;
    }
    if (step === 2 && memberLimit < 2) {
      toast.show({ title: t("groups.required"), description: t("groups.membersRequired"), tone: "warning" });
      return;
    }
    if (step === 3 && amountMinor <= 0) {
      toast.show({ title: t("groups.required"), description: t("groups.amountRequired"), tone: "warning" });
      return;
    }
    if (step < TOTAL) {
      const next = step + 1;
      // Choice/review cards need no keyboard: drop it so chips and the
      // footer button are never covered. Input steps (1 name, 3 amount)
      // keep it and the deck compacts instead.
      if (next !== 1 && next !== 3) Keyboard.dismiss();
      setStep(next);
    } else if (status === "success") goCreated(createdId);
    else {
      Keyboard.dismiss();
      submit();
    }
  };

  const handleBack = () => {
    if (navTimer.current) clearTimeout(navTimer.current);
    if (step > 1) setStep(step - 1);
    else onDone();
  };

  const freqLabel =
    frequency === "WEEKLY" ? t("groups.weekly")
    : frequency === "BIWEEKLY" ? t("groups.biweekly")
    : frequency === "MINUTE" ? t("groups.minute")
    : t("groups.monthly");

  const deck =
    step === 1
      ? { title: t("groups.createIqubTitle"), hint: t("groups.createIqubSub") }
      : step === 2
        ? { title: t("groups.groupSize"), hint: t("groups.groupSizeSub") }
        : step === 3
          ? { title: t("groups.amountTitle"), hint: t("groups.amountSub") }
          : step === 4
            ? { title: t("groups.howOften"), hint: t("groups.howOftenSub") }
            : step === 5
              ? { title: t("groups.payoutOrder"), hint: t("groups.payoutOrderSub") }
              : step === willStep
                ? { title: t("groups.willContribute"), hint: t("groups.willContributeSub") }
                : { title: t("groups.reviewTitle"), hint: t("groups.reviewIqubSub") };

  return (
    <ConfettiBurst trigger={burst || undefined} style={{ flex: 1 }}>
      <View
        style={[
          styles.root,
          { backgroundColor: colors.background, paddingTop: insets.top + 10 },
        ]}
      >
        <View style={styles.backRow}>
          <PageHeader onBack={handleBack} backLabel={t("groups.back")} style={styles.pageHeader} />
        </View>

        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          keyboardVerticalOffset={0}
        >
        <DeckShell
          step={step}
          total={TOTAL}
          eyebrow={t("common.question")}
          title={deck.title}
          hint={deck.hint}
          compact={kbVisible}
        >
          {step === 1 && (
            <>
              <Text style={[styles.label, { color: colors.textMuted }]}>{t("groups.iqubName")}</Text>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder={t("groups.iqubNamePh")}
                placeholderTextColor={colors.textSubtle}
                accessibilityLabel={t("groups.iqubName")}
                autoFocus
                style={[
                  styles.input,
                  { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text },
                ]}
              />
            </>
          )}

          {step === 2 && (
            <SeatPicker
              value={memberLimit}
              onChange={setMemberLimit}
              min={2}
              max={MAX_SEATS}
              title={t("groups.seats")}
              caption={t("groups.seatsCaption")}
            />
          )}

          {step === 3 && (
            <>
              <MoneyField
                value={amountMinor}
                onChangeValue={setAmountMinor}
                label={t("groups.eachContributes")}
                currency="ETB "
                autoFocus
                quickAmounts={[100_00, 500_00, 1_000_00, 5_000_00]}
                textStyle={styles.moneyText}
              />
              {amountMinor > 0 && (() => {
                // Honest pool maths from the entered amount x seats:
                // 1% platform cut off the pool, payout receives the rest.
                const poolMinor = amountMinor * memberLimit;
                const feeMinor = Math.round(poolMinor * 0.01);
                const payoutMinor = poolMinor - feeMinor;
                return (
                  // Tip Bubble replaces the old blue NoticeBar, whose
                  // one-line text truncated the fee note. Open by
                  // default; wrapper reserves the bubble height.
                  <View style={{ minHeight: poolTipOpen ? 150 : 44 }}>
                    <TipBubble
                      placement="bottom"
                      align="start"
                      width={300}
                      duration={0}
                      open={poolTipOpen}
                      onOpenChange={setPoolTipOpen}
                      accessibilityLabel={t("groups.totalPool")}
                      hintLabel={t("common.showTip")}
                      content={t("groups.poolFeeTip", {
                        pool: formatETB(poolMinor),
                        fee: formatETB(feeMinor),
                        payout: formatETB(payoutMinor),
                      })}
                    >
                      <View style={styles.poolAnchor}>
                        <HugeiconsIcon
                          icon={InformationCircleIcon}
                          size={20}
                          color={colors.azure}
                          strokeWidth={1.8}
                        />
                        <Text style={[styles.poolAnchorText, { color: colors.text }]}>
                          {t("groups.totalPool")}: ETB {formatETB(poolMinor, 0)}
                        </Text>
                      </View>
                    </TipBubble>
                  </View>
                );
              })()}
            </>
          )}

          {step === 4 && (
            <ChoiceCards
              accessibilityLabel={t("groups.frequency")}
              value={frequency}
              onValueChange={(v) => setFrequency(v as CreateIqubPayload["frequency"])}
              options={[
                { value: "WEEKLY", title: t("groups.weekly"), description: t("groups.weeklyDesc") },
                { value: "BIWEEKLY", title: t("groups.biweekly"), description: t("groups.biweeklyDesc") },
                { value: "MONTHLY", title: t("groups.monthly"), description: t("groups.monthlyDesc") },
                { value: "MINUTE", title: t("groups.minute"), description: t("groups.minuteDesc") },
              ]}
            />
          )}

          {step === 5 && (
            <ChoiceCards
              accessibilityLabel={t("groups.payoutOrder")}
              value={payoutOrder}
              onValueChange={(v) => setPayoutOrder(v as CreateIqubPayload["payout_order"])}
              options={[
                { value: "SEQUENTIAL", title: t("groups.sequential"), description: t("groups.sequentialDesc") },
                { value: "RANDOM", title: t("groups.random"), description: t("groups.randomDesc") },
              ]}
            />
          )}

          {step === willStep && (
            <ChoiceCards
              accessibilityLabel={t("groups.willContribute")}
              value={willContribute ? "yes" : "no"}
              onValueChange={(v) => setWillContribute(v === "yes")}
              options={[
                { value: "yes", title: t("groups.willYes"), description: t("groups.willYesDesc") },
                { value: "no", title: t("groups.willNoIqub"), description: t("groups.willNoIqubDesc") },
              ]}
            />
          )}

          {step === reviewStep && (
            <>
              <View style={styles.reviewHead}>
                <Text style={[styles.reviewName, { color: colors.text }]} numberOfLines={1}>{name}</Text>
                <StatusPill label={t("groups.open")} tone="success" />
              </View>
              <View>
                <DeckReviewRow label={t("groups.members")} value={String(memberLimit)} />
                <DeckReviewRow label={t("groups.contribution")} value={`ETB ${formatETB(amountMinor, 0)}`} />
                <DeckReviewRow label={t("groups.totalPool")} value={`ETB ${formatETB(amountMinor * memberLimit, 0)}`} />
                <DeckReviewRow label={t("groups.frequency")} value={freqLabel} />
                <DeckReviewRow
                  label={t("groups.payoutOrder")}
                  value={payoutOrder === "SEQUENTIAL" ? t("groups.sequential") : t("groups.random")}
                />
              </View>
              {status === "success" && createdId ? (
                <View style={styles.copyWrap}>
                  <Text style={[styles.label, { color: colors.textMuted }]}>{t("groups.groupId")}</Text>
                  <CopyChip
                    value={createdId}
                    label={t("groups.copy")}
                    onCopy={async (v) => {
                      await Clipboard.setStringAsync(v);
                      toast.show({ title: t("groups.copied"), tone: "success" });
                    }}
                  />
                </View>
              ) : null}
            </>
          )}
        </DeckShell>

        {/* Clearance above the floating Liquid Tabs (64pt bar + safe area);
            with the keyboard up, KeyboardAvoidingView lifts the footer and
            the tab clearance is not needed. */}
        <View style={[styles.footer, { paddingBottom: kbVisible ? 12 : TAB_BAR_CLEARANCE }]}>
          <StatusButton
            status={step === reviewStep ? status : "idle"}
            disabled={isPending}
            successLabel={createdId ? t("groups.viewGroup") : t("common.done")}
            errorLabel={t("groups.retry")}
            onPress={handleNext}
            style={styles.cta}
          >
            {step === reviewStep
              ? status === "success"
                ? createdId
                  ? t("groups.viewGroup")
                  : t("common.done")
                : t("groups.createIqub")
              : t("groups.continue")}
          </StatusButton>
        </View>
        </KeyboardAvoidingView>
      </View>
    </ConfettiBurst>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  backRow: { paddingHorizontal: 20, paddingBottom: 4 },
  pageHeader: { marginBottom: 0 },
  label: { fontSize: 13, fontWeight: "700" },
  input: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 16, minHeight: 56, fontSize: 16 },
  moneyText: { fontSize: 32 },
  poolAnchor: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44 },
  poolAnchorText: { fontSize: 15, fontWeight: "700", flexShrink: 1 },
  reviewHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  reviewName: { flex: 1, fontSize: 18, fontWeight: "800" },
  copyWrap: { gap: 8 },
  footer: { paddingHorizontal: 20, paddingTop: 4, alignItems: "center" },
  cta: { alignSelf: "center" },
});
