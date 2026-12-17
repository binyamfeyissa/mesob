import { useEffect, useRef, useState, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Notifications from "expo-notifications";
import * as Contacts from "expo-contacts";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react-native";
import {
  Calendar03Icon,
  CheckmarkCircle02Icon,
  Coins01Icon,
  ContactBookIcon,
  CrownIcon,
  HandHeartIcon,
  LockIcon,
  Notification01Icon,
  PiggyBankIcon,
  RotateClockwiseIcon,
  Shield02Icon,
  UmbrellaIcon,
  Wallet01Icon,
} from "@hugeicons/core-free-icons";
import { useOnboardingStore } from "../../../src/lib/onboardingStore";
import { useKinetikTheme } from "../../../src/lib/kinetik/tokens/theme";
import { LANGUAGES, useLanguageStore, useT, type Lang } from "../../../src/i18n";
import { ServerUrlLink } from "../../../src/components/mesob";
import { LetterMorph } from "../../../src/components/kinetik/letter-morph";
import { Onboarding } from "../../../src/components/kinetik/onboarding";
import { PulseToggle } from "../../../src/components/kinetik/pulse-toggle";
import { StatusButton, type ButtonStatus } from "../../../src/components/kinetik/status-button";
import { ThemeSwitch } from "../../../src/components/kinetik/theme-switch";
import { WordCascade } from "../../../src/components/kinetik/word-cascade";
import { useMesobScheme } from "../../../src/theme/mesob";

/**
 * Fresh Mesob onboarding on the Kinetik Onboarding template (paged panel +
 * progress track + tag + WordCascade title + PressJelly footer, Skip under
 * it). Three cards, designed for Mesob only:
 *   1. Iqub — a member ring around the pooled payout, rotation steps.
 *   2. Iddir — a shared-fund shield, support row, trust-loans row.
 *   3. Ready — PIN safety, notification/contact permissions (PulseToggle +
 *      StatusButton), and the pre-login Server URL setting.
 * Language chips, Theme Switch and Server URL sit above the template, so
 * all three work on every slide before login; picking a language morphs
 * the Iqub/Iddir word and re-cascades the card text at once.
 * Permission and completion errors never crash: try/catch everywhere,
 * navigation in finally. Dark grey ground, blue and gold accents only
 * (azure / ice tokens); no stock illustration, nothing carried over.
 */

const LANG_SHORT: Record<Lang, string> = {
  en: "English",
  am: "አማርኛ",
  om: "Oromoo",
  ti: "ትግርኛ",
};

type PermissionField = "notifications" | "contacts";

export default function OnboardingScreen() {
  const t = useT();
  const { colors } = useKinetikTheme();
  const { scheme, setScheme } = useMesobScheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const completeOnboarding = useOnboardingStore((s) => s.completeOnboarding);
  const lang = useLanguageStore((s) => s.lang);
  const setLang = useLanguageStore((s) => s.setLang);
  const [permissions, setPermissions] = useState<Record<PermissionField, boolean>>({
    notifications: false,
    contacts: false,
  });
  const [allowStatus, setAllowStatus] = useState<ButtonStatus>("idle");
  const finished = useRef(false);

  // Reflect permissions the OS already granted; failure just leaves them off.
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const n = await Notifications.getPermissionsAsync();
        if (alive && n.granted) setPermissions((p) => ({ ...p, notifications: true }));
      } catch {
        // Keep the toggle off; onboarding must not crash.
      }
      try {
        const c = await Contacts.getPermissionsAsync();
        if (alive && c.granted) setPermissions((p) => ({ ...p, contacts: true }));
      } catch {
        // Keep the toggle off; onboarding must not crash.
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const requestPermission = async (field: PermissionField): Promise<boolean> => {
    try {
      const result =
        field === "notifications"
          ? await Notifications.requestPermissionsAsync()
          : await Contacts.requestPermissionsAsync();
      setPermissions((p) => ({ ...p, [field]: result.granted }));
      return result.granted;
    } catch {
      setPermissions((p) => ({ ...p, [field]: false }));
      return false;
    }
  };

  const togglePermission = (field: PermissionField, value: boolean) => {
    setAllowStatus("idle");
    if (!value) {
      // Turning a toggle off only changes this screen; the OS grant is the
      // user's to revoke in system settings.
      setPermissions((p) => ({ ...p, [field]: false }));
      return;
    }
    void requestPermission(field);
  };

  const allowBoth = async () => {
    if (allowStatus === "loading") return;
    setAllowStatus("loading");
    try {
      const notifications = await requestPermission("notifications");
      const contacts = await requestPermission("contacts");
      setAllowStatus(notifications && contacts ? "success" : "error");
    } catch {
      setAllowStatus("error");
    }
  };

  // Skip and Allow & continue share this: persist best-effort, always land
  // on login, never twice.
  const handleComplete = async () => {
    if (finished.current) return;
    finished.current = true;
    try {
      await completeOnboarding();
    } catch {
      // Navigation proceeds even if persisting onboarding fails.
    } finally {
      router.replace("/login");
    }
  };

  const nativeLabel = LANGUAGES.find((l) => l.code === lang)?.nativeLabel ?? "English";

  const panel = (body: ReactNode) => (
    <ScrollView
      nestedScrollEnabled
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.panel}
    >
      {body}
    </ScrollView>
  );

  const sub = (active: boolean, text: string) => (
    <WordCascade
      text={text}
      replayKey={`${lang}-${active ? "on" : "off"}`}
      stagger={35}
      rise={8}
      style={[styles.sub, { color: colors.textMuted }]}
      containerStyle={styles.subWrap}
    />
  );

  const step = (icon: IconSvgElement, label: string, gold = false) => (
    <View
      key={label}
      style={[styles.step, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}
    >
      <HugeiconsIcon
        icon={icon}
        size={20}
        color={gold ? colors.ice : colors.azure}
        strokeWidth={1.8}
      />
      <Text style={[styles.stepText, { color: colors.text }]}>{label}</Text>
    </View>
  );

  const row = (icon: IconSvgElement, title: string, desc: string, gold = false) => (
    <View
      style={[styles.row, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}
    >
      <View
        style={[
          styles.rowIcon,
          { backgroundColor: gold ? colors.iceSoft : colors.azureSoft },
        ]}
      >
        <HugeiconsIcon
          icon={icon}
          size={20}
          color={gold ? colors.ice : colors.azure}
          strokeWidth={1.8}
        />
      </View>
      <View style={styles.rowText}>
        <Text style={[styles.rowTitle, { color: colors.text }]}>{title}</Text>
        <Text style={[styles.rowDesc, { color: colors.textMuted }]}>{desc}</Text>
      </View>
    </View>
  );

  const permRow = (icon: IconSvgElement, field: PermissionField, title: string, desc: string) => (
    <View
      style={[styles.row, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}
    >
      <View style={[styles.rowIcon, { backgroundColor: colors.azureSoft }]}>
        <HugeiconsIcon icon={icon} size={20} color={colors.azure} strokeWidth={1.8} />
      </View>
      <View style={styles.rowText}>
        <PulseToggle
          value={permissions[field]}
          onValueChange={(v) => togglePermission(field, v)}
          label={title}
          description={desc}
          activeColor={colors.azure}
        />
      </View>
    </View>
  );

  // Card 1 visual: six members on a ring, the gold seat is this round's
  // payout, the pooled money sits in the middle with the morphing word.
  const iqubRing = (
    <View style={styles.ringWrap}>
      <View style={[styles.ringTrack, { borderColor: colors.azureSoft }]} />
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const angle = ((i * 60 - 90) * Math.PI) / 180;
        const left = 66 + 49 * Math.cos(angle) - 17;
        const top = 66 + 49 * Math.sin(angle) - 17;
        const payout = i === 0;
        const next = i === 1;
        return (
          <View
            key={i}
            style={[
              styles.member,
              {
                left,
                top,
                backgroundColor: payout ? colors.ice : colors.surfaceRaised,
                borderColor: payout ? colors.ice : next ? colors.azure : colors.border,
                borderWidth: next ? 2 : 1,
              },
            ]}
          >
            {payout ? (
              <HugeiconsIcon icon={CrownIcon} size={17} color={colors.onIce} strokeWidth={2} />
            ) : (
              <Text style={[styles.memberNum, { color: next ? colors.azure : colors.textMuted }]}>
                {i + 1}
              </Text>
            )}
          </View>
        );
      })}
      <View
        style={[
          styles.ringCenter,
          { backgroundColor: colors.iceSoft, borderColor: colors.ice },
        ]}
      >
        <HugeiconsIcon icon={Coins01Icon} size={20} color={colors.ice} strokeWidth={1.8} />
        <LetterMorph
          text={t("auth.obIqubWord")}
          textStyle={[styles.morphWord, { color: colors.text }]}
        />
      </View>
    </View>
  );

  // Card 2 visual: concentric blue/gold rings guarding a helping hand,
  // member dots standing around the shared fund.
  const iddirShield = (
    <View style={styles.shieldWrap}>
      <View style={[styles.shieldOuter, { borderColor: colors.azureSoft }]} />
      <View style={[styles.shieldMid, { borderColor: colors.iceSoft }]} />
      {[0, 1, 2, 3].map((i) => {
        const angle = ((i * 90 + 45) * Math.PI) / 180;
        return (
          <View
            key={i}
            style={[
              styles.shieldDot,
              {
                left: 56 + 50 * Math.cos(angle) - 7,
                top: 56 + 50 * Math.sin(angle) - 7,
                backgroundColor: i % 2 === 0 ? colors.azure : colors.ice,
              },
            ]}
          />
        );
      })}
      <View
        style={[
          styles.shieldCenter,
          { backgroundColor: colors.surfaceRaised, borderColor: colors.border },
        ]}
      >
        <HugeiconsIcon icon={HandHeartIcon} size={30} color={colors.azure} strokeWidth={1.7} />
        <LetterMorph
          text={t("auth.obIddirWord")}
          textStyle={[styles.morphWordSmall, { color: colors.text }]}
        />
      </View>
    </View>
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.topBar, { paddingTop: insets.top + 6 }]}>
        <ThemeSwitch
          value={scheme}
          onValueChange={setScheme}
          accessibilityLabel={t("settings.darkMode")}
        />
        <View style={styles.brand}>
          <View style={[styles.brandDot, { backgroundColor: colors.ice }]} />
          <Text style={[styles.brandText, { color: colors.text }]}>Mesob</Text>
        </View>
        <View style={styles.serverWrap}>
          <ServerUrlLink />
        </View>
      </View>

      <View
        style={styles.langRow}
        accessibilityRole="radiogroup"
        accessibilityLabel={t("settings.language")}
      >
        {LANGUAGES.map((l) => {
          const selected = l.code === lang;
          return (
            <Pressable
              key={l.code}
              onPress={() => setLang(l.code)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={`${t("settings.language")}: ${l.nativeLabel}`}
              hitSlop={4}
              style={[
                styles.langChip,
                {
                  backgroundColor: selected ? colors.azure : colors.surfaceRaised,
                  borderColor: selected ? colors.azure : colors.border,
                },
              ]}
            >
              {selected ? (
                <HugeiconsIcon
                  icon={CheckmarkCircle02Icon}
                  size={14}
                  color={colors.onAzure}
                  strokeWidth={2}
                />
              ) : null}
              <Text
                numberOfLines={1}
                style={[
                  styles.langChipText,
                  { color: selected ? colors.onAzure : colors.textMuted },
                ]}
              >
                {LANG_SHORT[l.code]}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* The template adds its own top inset padding; pull it up by the
          inset so the top controls above do not double the safe area and
          the footer button stays fully on screen. */}
      <View style={[styles.templateWrap, { marginTop: -insets.top }]}>
        <Onboarding
          slides={[
            {
              key: "iqub",
              tag: t("auth.obIqubTag"),
              title: t("auth.obIqubTitle"),
              visual: (active) =>
                panel(
                  <>
                    {sub(active, t("auth.obIqubSub"))}
                    {iqubRing}
                    <View
                      style={[
                        styles.payoutChip,
                        { backgroundColor: colors.iceSoft, borderColor: colors.ice },
                      ]}
                    >
                      <HugeiconsIcon
                        icon={CrownIcon}
                        size={14}
                        color={colors.ice}
                        strokeWidth={2}
                      />
                      <Text style={[styles.payoutText, { color: colors.text }]}>
                        {t("auth.obIqubPayout")}
                      </Text>
                    </View>
                    <View style={styles.steps}>
                      {step(PiggyBankIcon, t("auth.obIqubStep1"))}
                      {step(Wallet01Icon, t("auth.obIqubStep2"), true)}
                      {step(RotateClockwiseIcon, t("auth.obIqubStep3"))}
                    </View>
                    <View style={styles.noteRow}>
                      <HugeiconsIcon
                        icon={Calendar03Icon}
                        size={16}
                        color={colors.azure}
                        strokeWidth={1.8}
                      />
                      <Text style={[styles.noteText, { color: colors.textMuted }]}>
                        {t("auth.obIqubNote")}
                      </Text>
                    </View>
                  </>,
                ),
            },
            {
              key: "iddir",
              tag: t("auth.obIddirTag"),
              title: t("auth.obIddirTitle"),
              visual: (active) =>
                panel(
                  <>
                    {sub(active, t("auth.obIddirSub"))}
                    {iddirShield}
                    <View style={styles.steps}>
                      {step(PiggyBankIcon, t("auth.obIddirStep1"))}
                      {step(UmbrellaIcon, t("auth.obIddirStep2"), true)}
                      {step(Shield02Icon, t("auth.obIddirStep3"))}
                    </View>
                    {row(HandHeartIcon, t("auth.obIddirRowTitle"), t("auth.obIddirRowDesc"))}
                    {row(Wallet01Icon, t("auth.obLoanRowTitle"), t("auth.obLoanRowDesc"), true)}
                  </>,
                ),
            },
            {
              key: "ready",
              tag: t("auth.obReadyTag"),
              title: t("auth.obReadyTitle"),
              visual: (active) =>
                panel(
                  <>
                    <LetterMorph
                      text={nativeLabel}
                      textStyle={[styles.morphLang, { color: colors.text }]}
                      style={styles.morphWrap}
                    />
                    {sub(active, t("auth.obReadySub"))}
                    {row(LockIcon, t("auth.obPinTitle"), t("auth.obPinDesc"), true)}
                    {permRow(
                      Notification01Icon,
                      "notifications",
                      t("auth.obNotifTitle"),
                      t("auth.obNotifDesc"),
                    )}
                    {permRow(
                      ContactBookIcon,
                      "contacts",
                      t("auth.obContactsTitle"),
                      t("auth.obContactsDesc"),
                    )}
                    <View style={styles.statusWrap}>
                      <StatusButton
                        status={allowStatus}
                        onPress={() => void allowBoth()}
                        successLabel={t("auth.obAllowDone")}
                        errorLabel={t("auth.obAllowRetry")}
                      >
                        {t("auth.obAllowBoth")}
                      </StatusButton>
                    </View>
                    <Text style={[styles.serverNote, { color: colors.textMuted }]}>
                      {t("auth.obServerNote")}
                    </Text>
                    <ServerUrlLink />
                  </>,
                ),
            },
          ]}
          onFinish={() => void handleComplete()}
          onSkip={() => void handleComplete()}
          nextLabel={t("auth.continue")}
          finishLabel={t("auth.allowContinue")}
          skipLabel={t("auth.skip")}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
  },
  brand: { flexDirection: "row", alignItems: "center", gap: 7, marginLeft: 2 },
  brandDot: { width: 9, height: 9, borderRadius: 5 },
  brandText: { fontSize: 17, fontWeight: "800", letterSpacing: -0.3 },
  serverWrap: { flex: 1, alignItems: "flex-end", minWidth: 0, marginLeft: 8 },
  langRow: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 20,
    paddingTop: 2,
    paddingBottom: 4,
  },
  langChip: {
    flex: 1,
    height: 36,
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingHorizontal: 4,
  },
  langChipText: { fontSize: 13, fontWeight: "700" },
  templateWrap: { flex: 1 },
  panel: { padding: 14, gap: 10, flexGrow: 1, justifyContent: "center" },
  subWrap: { alignSelf: "stretch" },
  sub: { fontSize: 14, lineHeight: 20, textAlign: "center" },
  ringWrap: { width: 132, height: 132, alignSelf: "center" },
  ringTrack: {
    position: "absolute",
    left: 17,
    top: 17,
    width: 98,
    height: 98,
    borderRadius: 49,
    borderWidth: 10,
  },
  member: {
    position: "absolute",
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  memberNum: { fontSize: 13, fontWeight: "800" },
  ringCenter: {
    position: "absolute",
    left: 34,
    top: 34,
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 1,
  },
  morphWord: { fontSize: 18, fontWeight: "800", letterSpacing: -0.3 },
  morphWordSmall: { fontSize: 15, fontWeight: "800", letterSpacing: -0.3 },
  payoutChip: {
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginTop: -6,
  },
  payoutText: { fontSize: 13, fontWeight: "700" },
  steps: { flexDirection: "row", gap: 8 },
  step: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 8,
    paddingVertical: 8,
    alignItems: "center",
    gap: 5,
  },
  stepText: { fontSize: 12.5, lineHeight: 16, fontWeight: "700", textAlign: "center" },
  noteRow: { flexDirection: "row", alignItems: "flex-start", gap: 8, paddingHorizontal: 4 },
  noteText: { flex: 1, fontSize: 13, lineHeight: 18 },
  shieldWrap: { width: 112, height: 112, alignSelf: "center" },
  shieldOuter: {
    position: "absolute",
    left: 6,
    top: 6,
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 10,
  },
  shieldMid: {
    position: "absolute",
    left: 18,
    top: 18,
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 8,
  },
  shieldDot: { position: "absolute", width: 14, height: 14, borderRadius: 7 },
  shieldCenter: {
    position: "absolute",
    left: 26,
    top: 26,
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 1,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: 1,
    borderRadius: 18,
    padding: 10,
  },
  rowIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  rowText: { flex: 1 },
  rowTitle: { fontSize: 15, fontWeight: "700" },
  rowDesc: { fontSize: 13, lineHeight: 18, marginTop: 2 },
  morphWrap: { alignSelf: "center" },
  morphLang: { fontSize: 28, fontWeight: "800", letterSpacing: -0.5 },
  statusWrap: { alignItems: "center" },
  serverNote: { fontSize: 13, lineHeight: 18, textAlign: "center" },
});
