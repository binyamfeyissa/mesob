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
import { useEffect, useState } from "react";
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import * as Clipboard from "expo-clipboard";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";
import { apiFetch } from "../../api/client";
import { useAuthStore } from "../../lib/authStore";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { ChoiceCards } from "../../components/kinetik/choice-cards";
import { ConfettiBurst } from "../../components/kinetik/confetti-burst";
import { CopyChip } from "../../components/kinetik/copy-chip";
import { MoneyField } from "../../components/kinetik/money-field";
import { NoticeBar } from "../../components/kinetik/notice-bar";
import { SeatPicker } from "../../components/kinetik/seat-picker";
import { StatusButton, type ButtonStatus } from "../../components/kinetik/status-button";
import { StatusPill, TAB_BAR_CLEARANCE, formatETB, useToast } from "../../components/mesob";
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
  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", () => setKbVisible(true));
    const hide = Keyboard.addListener("keyboardDidHide", () => setKbVisible(false));
    return () => { show.remove(); hide.remove(); };
  }, []);

  const queryClient = useQueryClient();

  const { mutate, isPending } = useMutation({
    mutationFn: createIqubGroup,
    onSuccess: (res: any) => {
      queryClient.invalidateQueries({ queryKey: ["iqub-groups"] });
      const groupId = res?.data?.group_id || res?.group_id || "";
      setCreatedId(groupId);
      setStatus("success");
      setBurst((b) => b + 1);
      toast.show({ title: t("groups.success"), description: t("groups.createdIqub", { name }), tone: "success" });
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
    if (step < TOTAL) setStep(step + 1);
    else if (status === "success") onDone(createdId || undefined);
    else submit();
  };

  const handleBack = () => {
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
          <Pressable
            onPress={handleBack}
            accessibilityRole="button"
            accessibilityLabel={t("groups.back")}
            style={[styles.backBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <HugeiconsIcon icon={ArrowLeft01Icon} size={20} color={colors.text} strokeWidth={1.8} />
          </Pressable>
        </View>

        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
        <DeckShell
          step={step}
          total={TOTAL}
          eyebrow={t("common.question")}
          title={deck.title}
          hint={deck.hint}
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
              {amountMinor > 0 && (
                <NoticeBar
                  messages={[
                    {
                      text: `${t("groups.totalPool")}: ETB ${formatETB(amountMinor * memberLimit, 0)} · ${t("groups.feeNote")}`,
                    },
                  ]}
                />
              )}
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
            successLabel={t("common.done")}
            errorLabel={t("groups.retry")}
            onPress={handleNext}
            style={styles.cta}
          >
            {step === reviewStep
              ? status === "success"
                ? t("common.done")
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
  backBtn: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  label: { fontSize: 13, fontWeight: "700" },
  input: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 16, minHeight: 56, fontSize: 16 },
  moneyText: { fontSize: 32 },
  reviewHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  reviewName: { flex: 1, fontSize: 18, fontWeight: "800" },
  copyWrap: { gap: 8 },
  footer: { paddingHorizontal: 20, paddingTop: 4, alignItems: "center" },
  cta: { alignSelf: "center" },
});
