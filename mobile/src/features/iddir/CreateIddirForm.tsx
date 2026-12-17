/**
 * Create Iddir — full Question Deck reimagination.
 * Every question lives inside the deck card: name + description, typed
 * MoneyField premium, ChoiceCards frequency, typed MoneyField benefit,
 * agent will-contribute, review card, and the success card with CopyChip.
 * No X button, no duplicate header or step dots — one back button, deck
 * dashes, StatusButton footer with clearance. Confetti on real success.
 * Payload unchanged: {name, description, premium_minor, benefit_minor,
 * frequency, will_contribute}. No member-count or start-date field exists
 * in this API, so no SeatPicker/calendar question is faked here.
 */
import { useEffect, useState } from "react";
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import * as Clipboard from "expo-clipboard";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { ArrowLeft01Icon, CheckmarkCircle02Icon, InformationCircleIcon } from "@hugeicons/core-free-icons";
import { apiFetch } from "../../api/client";
import { useAuthStore } from "../../lib/authStore";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { ChoiceCards } from "../../components/kinetik/choice-cards";
import { ConfettiBurst } from "../../components/kinetik/confetti-burst";
import { CopyChip } from "../../components/kinetik/copy-chip";
import { GrowArea } from "../../components/kinetik/grow-area";
import { MoneyField } from "../../components/kinetik/money-field";
import { NoticeBar } from "../../components/kinetik/notice-bar";
import { StatusButton, type ButtonStatus } from "../../components/kinetik/status-button";
import { TAB_BAR_CLEARANCE, formatETB, useToast } from "../../components/mesob";
import { useT } from "../../i18n";
import { DeckReviewRow, DeckShell } from "../iqub/deck-shell";

interface CreateIddirPayload {
  name: string;
  description: string;
  premium_minor: number;
  benefit_minor: number;
  frequency: string;
  will_contribute?: boolean;
}

async function createIddirGroup(
  payload: CreateIddirPayload
): Promise<{ data: { group_id: string } }> {
  return apiFetch("/iddir/groups", { method: "POST", body: JSON.stringify(payload) });
}

interface Props {
  onDone: (groupId?: string) => void;
}

export function CreateIddirForm({ onDone }: Props) {
  const t = useT();
  const toast = useToast();
  const { colors } = useKinetikTheme();
  const insets = useSafeAreaInsets();
  const isAgent = useAuthStore((s) => s.user?.role === "AGENT");
  // Deck cards: 1 name/description, 2 premium, 3 frequency, 4 benefit,
  // 5 agent will-contribute (agent only), review, then success card.
  const reviewStep = isAgent ? 6 : 5;
  const successStep = reviewStep + 1;
  const willStep = isAgent ? 5 : -1;

  const [step, setStep] = useState(1);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [premiumMinor, setPremiumMinor] = useState(0);
  const [benefitMinor, setBenefitMinor] = useState(0);
  const [frequency, setFrequency] = useState("MONTHLY");
  const [willContribute, setWillContribute] = useState(true);
  const [groupId, setGroupId] = useState("");
  const [status, setStatus] = useState<ButtonStatus>("idle");
  const [burst, setBurst] = useState(0);
  const [kbVisible, setKbVisible] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", () => setKbVisible(true));
    const hide = Keyboard.addListener("keyboardDidHide", () => setKbVisible(false));
    return () => { show.remove(); hide.remove(); };
  }, []);

  const queryClient = useQueryClient();

  const { mutate, isPending } = useMutation({
    mutationFn: createIddirGroup,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["iddir-groups"] });
      setGroupId(data.data.group_id);
      setStatus("success");
      setBurst((b) => b + 1);
      setStep(successStep);
    },
    onError: (e: any) => {
      setStatus("error");
      toast.show({
        title: t("groups.failed"),
        description: e?.message ?? t("groups.createIddirFailed"),
        tone: "danger",
      });
    },
  });

  const handleSubmit = () => {
    setStatus("loading");
    mutate({
      name: name.trim(),
      description: description.trim(),
      premium_minor: premiumMinor,
      benefit_minor: benefitMinor,
      frequency,
      will_contribute: willContribute,
    });
  };

  const handleNext = () => {
    if (step === 1 && !name.trim()) {
      toast.show({ title: t("groups.required"), description: t("groups.nameRequired"), tone: "warning" });
      return;
    }
    if ((step === 2 && premiumMinor <= 0) || (step === 4 && benefitMinor <= 0)) {
      toast.show({ title: t("groups.required"), description: t("groups.amountRequired"), tone: "warning" });
      return;
    }
    if (step < reviewStep) setStep(step + 1);
    else if (step === successStep) onDone(groupId);
    else handleSubmit();
  };

  const handleBack = () => {
    if (step === successStep) onDone(groupId);
    else if (step > 1) setStep(step - 1);
    else onDone();
  };

  const freqLabel =
    frequency === "WEEKLY" ? t("groups.weekly")
    : frequency === "QUARTERLY" ? t("groups.quarterly")
    : t("groups.monthly");

  const deck =
    step === 1
      ? { title: t("groups.createIddirTitle"), hint: t("groups.basicInfoSub") }
      : step === 2
        ? { title: t("groups.contribBenefit"), hint: t("groups.contribBenefitSub") }
        : step === 3
          ? { title: t("groups.howOften"), hint: t("groups.paymentSchedule") }
          : step === 4
            ? { title: t("groups.benefitPayout"), hint: t("groups.benefitInfo") }
            : step === willStep
              ? { title: t("groups.willContribute"), hint: t("groups.willContributeSub") }
              : step === successStep
                ? { title: t("groups.groupCreated"), hint: t("groups.groupCreatedText", { name }) }
                : { title: t("groups.reviewTitle"), hint: t("groups.reviewIddirSub") };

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
          step={Math.min(step, reviewStep)}
          total={reviewStep}
          eyebrow={t("common.question")}
          title={deck.title}
          hint={deck.hint}
        >
          {step === 1 && (
            <>
              <Text style={[styles.label, { color: colors.textMuted }]}>{t("groups.groupName")}</Text>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder={t("groups.iddirNamePh")}
                placeholderTextColor={colors.textSubtle}
                accessibilityLabel={t("groups.groupName")}
                autoFocus
                style={[
                  styles.input,
                  { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text },
                ]}
              />
              <GrowArea
                label={t("groups.descriptionOpt")}
                value={description}
                onChangeText={setDescription}
                placeholder={t("groups.descriptionPh")}
                maxLength={100}
                minLines={3}
              />
            </>
          )}

          {step === 2 && (
            <MoneyField
              value={premiumMinor}
              onChangeValue={setPremiumMinor}
              label={t("groups.premiumAmount")}
              currency="ETB "
              autoFocus
              quickAmounts={[100_00, 200_00, 500_00, 1_000_00]}
              textStyle={styles.moneyText}
            />
          )}

          {step === 3 && (
            <ChoiceCards
              accessibilityLabel={t("groups.frequency")}
              value={frequency}
              onValueChange={setFrequency}
              options={[
                { value: "WEEKLY", title: t("groups.weekly"), description: t("groups.weeklyDesc") },
                { value: "MONTHLY", title: t("groups.monthly"), description: t("groups.monthlyDesc") },
                { value: "QUARTERLY", title: t("groups.quarterly"), description: t("groups.quarterlyDesc") },
              ]}
            />
          )}

          {step === 4 && (
            <>
              <MoneyField
                value={benefitMinor}
                onChangeValue={setBenefitMinor}
                label={t("groups.benefitAmount")}
                currency="ETB "
                autoFocus
                quickAmounts={[10_000_00, 50_000_00, 100_000_00]}
                textStyle={styles.moneyText}
              />
              <NoticeBar
                messages={[{ text: t("groups.benefitInfo") }]}
                leading={
                  <HugeiconsIcon icon={InformationCircleIcon} size={17} color={colors.onAzure} strokeWidth={1.8} />
                }
              />
            </>
          )}

          {step === willStep && (
            <ChoiceCards
              accessibilityLabel={t("groups.willContribute")}
              value={willContribute ? "yes" : "no"}
              onValueChange={(v) => setWillContribute(v === "yes")}
              options={[
                { value: "yes", title: t("groups.willYes"), description: t("groups.willYesDesc") },
                { value: "no", title: t("groups.willNoIqub"), description: t("groups.willNoIddirDesc") },
              ]}
            />
          )}

          {step === reviewStep && (
            <View>
              <DeckReviewRow label={t("groups.groupName")} value={name} />
              <DeckReviewRow label={t("groups.description")} value={description || "—"} />
              <DeckReviewRow
                label={t("groups.contribution")}
                value={`ETB ${formatETB(premiumMinor, 0)} / ${freqLabel}`}
              />
              <DeckReviewRow label={t("groups.benefitPayout")} value={`ETB ${formatETB(benefitMinor, 0)}`} />
            </View>
          )}

          {step === successStep && (
            <>
              <View style={styles.successIcon}>
                <HugeiconsIcon icon={CheckmarkCircle02Icon} size={72} color={colors.success} strokeWidth={1.5} />
              </View>
              <View style={styles.copyWrap}>
                <Text style={[styles.label, { color: colors.textMuted }]}>{t("groups.groupId")}</Text>
                <CopyChip
                  value={groupId}
                  label={t("groups.copy")}
                  onCopy={async (v) => {
                    await Clipboard.setStringAsync(v);
                    toast.show({ title: t("groups.copied"), tone: "success" });
                  }}
                />
              </View>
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
            {step === successStep
              ? t("common.done")
              : step === reviewStep
                ? t("groups.createIddir")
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
  successIcon: { alignItems: "center", paddingVertical: 10 },
  copyWrap: { gap: 8 },
  footer: { paddingHorizontal: 20, paddingTop: 4, alignItems: "center" },
  cta: { alignSelf: "center" },
});
