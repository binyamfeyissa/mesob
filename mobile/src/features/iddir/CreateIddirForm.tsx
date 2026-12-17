/**
 * Create Iddir wizard — Kinetik Phase 2.
 * MoneyField premium/benefit, ChoiceCards frequency / agent choice,
 * GrowArea description, CopyChip group id on success.
 * Payload unchanged: {name, description, premium_minor, benefit_minor,
 * frequency, will_contribute}.
 */
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import * as Clipboard from "expo-clipboard";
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
import { Card, TAB_BAR_CLEARANCE, formatETB, useToast } from "../../components/mesob";
import { useT } from "../../i18n";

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
  const isAgent = useAuthStore((s) => s.user?.role === "AGENT");
  const maxFormStep = isAgent ? 4 : 3;
  const reviewStep = maxFormStep;
  const successStep = maxFormStep + 1;
  const willStep = isAgent ? 3 : -1;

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
    if (step === 2 && (premiumMinor <= 0 || benefitMinor <= 0)) {
      toast.show({ title: t("groups.required"), description: t("groups.amountRequired"), tone: "warning" });
      return;
    }
    if (step < reviewStep) setStep(step + 1);
    else handleSubmit();
  };

  const freqLabel =
    frequency === "WEEKLY" ? t("groups.weekly")
    : frequency === "QUARTERLY" ? t("groups.quarterly")
    : t("groups.monthly");

  if (step === successStep) {
    return (
      <ConfettiBurst trigger={burst || undefined} style={{ flex: 1 }}>
        <View style={[styles.success, { backgroundColor: colors.background }]}>
          <HugeiconsIcon icon={CheckmarkCircle02Icon} size={76} color={colors.success} strokeWidth={1.5} />
          <Text style={[styles.title, styles.center, { color: colors.text }]}>{t("groups.groupCreated")}</Text>
          <Text style={[styles.sub, styles.center, { color: colors.textMuted }]}>
            {t("groups.groupCreatedText", { name })}
          </Text>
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
          <StatusButton status="idle" onPress={() => onDone(groupId)} style={styles.cta}>
            {t("common.done")}
          </StatusButton>
        </View>
      </ConfettiBurst>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <Pressable
          onPress={() => (step === 1 ? onDone() : setStep(step - 1))}
          accessibilityRole="button"
          accessibilityLabel={t("groups.back")}
          style={[styles.backBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <HugeiconsIcon icon={ArrowLeft01Icon} size={20} color={colors.text} strokeWidth={1.8} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]}>{t("groups.createIddirTitle")}</Text>
        <Text style={[styles.stepText, { color: colors.textMuted }]}>
          {t("groups.stepOf", { step, total: reviewStep })}
        </Text>
      </View>
      <View style={styles.dots}>
        {Array.from({ length: reviewStep }).map((_, i) => (
          <View
            key={i}
            style={[styles.dot, { backgroundColor: i + 1 <= step ? colors.azure : colors.surfaceSunken }]}
          />
        ))}
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {step === 1 && (
          <View style={styles.stepWrap}>
            <Text style={[styles.title, { color: colors.text }]}>{t("groups.basicInfo")}</Text>
            <Text style={[styles.sub, { color: colors.textMuted }]}>{t("groups.basicInfoSub")}</Text>
            <Text style={[styles.label, { color: colors.textMuted }]}>{t("groups.groupName")}</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder={t("groups.iddirNamePh")}
              placeholderTextColor={colors.textSubtle}
              accessibilityLabel={t("groups.groupName")}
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
          </View>
        )}

        {step === 2 && (
          <View style={styles.stepWrap}>
            <Text style={[styles.title, { color: colors.text }]}>{t("groups.contribBenefit")}</Text>
            <Text style={[styles.sub, { color: colors.textMuted }]}>{t("groups.contribBenefitSub")}</Text>
            <Card>
              <MoneyField
                value={premiumMinor}
                onChangeValue={setPremiumMinor}
                label={t("groups.premiumAmount")}
                currency="ETB"
              />
            </Card>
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
            <Card>
              <MoneyField
                value={benefitMinor}
                onChangeValue={setBenefitMinor}
                label={t("groups.benefitAmount")}
                currency="ETB"
              />
            </Card>
            <NoticeBar
              messages={[{ text: t("groups.benefitInfo") }]}
              leading={
                <HugeiconsIcon icon={InformationCircleIcon} size={17} color={colors.onAzure} strokeWidth={1.8} />
              }
            />
          </View>
        )}

        {step === willStep && (
          <View style={styles.stepWrap}>
            <Text style={[styles.title, { color: colors.text }]}>{t("groups.willContribute")}</Text>
            <Text style={[styles.sub, { color: colors.textMuted }]}>{t("groups.willContributeSub")}</Text>
            <ChoiceCards
              accessibilityLabel={t("groups.willContribute")}
              value={willContribute ? "yes" : "no"}
              onValueChange={(v) => setWillContribute(v === "yes")}
              options={[
                { value: "yes", title: t("groups.willYes"), description: t("groups.willYesDesc") },
                { value: "no", title: t("groups.willNoIqub"), description: t("groups.willNoIddirDesc") },
              ]}
            />
          </View>
        )}

        {step === reviewStep && (
          <View style={styles.stepWrap}>
            <Text style={[styles.title, { color: colors.text }]}>{t("groups.reviewTitle")}</Text>
            <Text style={[styles.sub, { color: colors.textMuted }]}>{t("groups.reviewIddirSub")}</Text>
            <Card>
              {[
                [t("groups.groupName"), name],
                [t("groups.description"), description || "—"],
                [t("groups.contribution"), `ETB ${formatETB(premiumMinor, 0)} / ${freqLabel}`],
                [t("groups.benefitPayout"), `ETB ${formatETB(benefitMinor, 0)}`],
              ].map(([label, value]) => (
                <View key={label} style={styles.reviewRow}>
                  <Text style={[styles.reviewLabel, { color: colors.textMuted }]}>{label}</Text>
                  <Text style={[styles.reviewValue, { color: colors.text }]}>{value}</Text>
                </View>
              ))}
            </Card>
          </View>
        )}
      </ScrollView>

      <View style={styles.footer}>
        <StatusButton
          status={step === reviewStep ? status : "idle"}
          disabled={isPending}
          successLabel={t("common.done")}
          errorLabel={t("groups.retry")}
          onPress={handleNext}
          style={styles.cta}
        >
          {step === reviewStep ? t("groups.createIddir") : t("groups.continue")}
        </StatusButton>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 20, paddingVertical: 12 },
  backBtn: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  headerTitle: { flex: 1, fontSize: 17, fontWeight: "800" },
  stepText: { fontSize: 12, fontWeight: "700" },
  dots: { flexDirection: "row", gap: 6, justifyContent: "center", paddingBottom: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  content: { paddingHorizontal: 20, paddingBottom: TAB_BAR_CLEARANCE, gap: 14 },
  stepWrap: { gap: 14 },
  title: { fontSize: 24, fontWeight: "800", letterSpacing: -0.4 },
  sub: { fontSize: 14.5, lineHeight: 21 },
  center: { textAlign: "center" },
  label: { fontSize: 13, fontWeight: "700" },
  input: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 16, minHeight: 56, fontSize: 16 },
  reviewRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 9, gap: 16 },
  reviewLabel: { fontSize: 13.5 },
  reviewValue: { fontSize: 14, fontWeight: "800", flexShrink: 1, textAlign: "right" },
  footer: { paddingHorizontal: 20, paddingBottom: 20, alignItems: "center" },
  cta: { alignSelf: "center" },
  success: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 24, gap: 14 },
  copyWrap: { alignSelf: "stretch", gap: 8 },
});
