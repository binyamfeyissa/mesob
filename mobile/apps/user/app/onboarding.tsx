import { useRef, useState, type ReactNode } from "react";
import {
  Image, Pressable, ScrollView, StyleSheet, Text, View,
  useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Notifications from "expo-notifications";
import * as Contacts from "expo-contacts";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react-native";
import {
  ArrowLeft01Icon, ContactBookIcon, CreditCardIcon, MoneySend01Icon,
  Notification01Icon, Shield02Icon, UserMultiple02Icon,
} from "@hugeicons/core-free-icons";
import { useOnboardingStore } from "../../../src/lib/onboardingStore";
import { useKinetikTheme } from "../../../src/lib/kinetik/tokens/theme";
import { LANGUAGES, useLanguageStore, useT, type Lang } from "../../../src/i18n";
import { Card, IconButton, ServerUrlLink } from "../../../src/components/mesob";
import { GlideRadio } from "../../../src/components/kinetik/glide-radio";
import { LetterMorph } from "../../../src/components/kinetik/letter-morph";
import { PageDots } from "../../../src/components/kinetik/page-dots";
import { PulseToggle } from "../../../src/components/kinetik/pulse-toggle";
import { StatusButton } from "../../../src/components/kinetik/status-button";
import { WordCascade } from "../../../src/components/kinetik/word-cascade";

/**
 * Language first (persisted via useLanguageStore), then services, then
 * real permission requests. Skip and finish both complete onboarding.
 * (Kinetik Onboarding component not used: its internal imports are
 * wrong-depth and do not resolve — PageDots/WordCascade/LetterMorph instead.)
 */
export default function OnboardingScreen() {
  const t = useT();
  const { colors } = useKinetikTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const pager = useRef<ScrollView>(null);
  const completeOnboarding = useOnboardingStore((s) => s.completeOnboarding);
  const lang = useLanguageStore((s) => s.lang);
  const setLang = useLanguageStore((s) => s.setLang);
  const [step, setStep] = useState(0);
  const [permissions, setPermissions] = useState({ notifications: false, contacts: false });

  const togglePermission = async (field: "notifications" | "contacts", value: boolean) => {
    if (!value) {
      setPermissions((p) => ({ ...p, [field]: false }));
      return;
    }
    try {
      const result =
        field === "notifications"
          ? await Notifications.requestPermissionsAsync()
          : await Contacts.requestPermissionsAsync();
      setPermissions((p) => ({ ...p, [field]: result.granted }));
    } catch {
      // Permission errors must never crash onboarding; keep toggle off.
      setPermissions((p) => ({ ...p, [field]: false }));
    }
  };

  const handleComplete = async () => {
    try {
      await completeOnboarding();
    } catch {
      // Navigation proceeds even if persisting onboarding fails.
    } finally {
      router.replace("/login");
    }
  };

  const goTo = (next: number) => {
    pager.current?.scrollTo({ x: width * next, animated: true });
    setStep(next);
  };
  const onSettle = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.round(e.nativeEvent.contentOffset.x / width);
    if (next !== step) setStep(next);
  };
  const last = step === 2;
  const nativeLabel = LANGUAGES.find((l) => l.code === lang)?.nativeLabel ?? "English";

  const row = (icon: IconSvgElement, title: string, desc: string) => (
    <View
      key={title}
      style={[styles.row, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}
    >
      <View style={[styles.rowIcon, { backgroundColor: colors.azureSoft }]}>
        <HugeiconsIcon icon={icon} size={20} color={colors.azure} strokeWidth={1.8} />
      </View>
      <View style={styles.rowText}>
        <Text style={[styles.rowTitle, { color: colors.text }]}>{title}</Text>
        <Text style={[styles.rowDesc, { color: colors.textMuted }]}>{desc}</Text>
      </View>
    </View>
  );

  const page = (index: number, tag: string, title: string, body: ReactNode) => (
    <View style={[styles.page, { width }]}>
      <Text style={[styles.tag, { color: colors.azure }]}>{tag}</Text>
      <WordCascade
        key={step === index ? `on-${index}` : `off-${index}`}
        text={title}
        style={[styles.title, { color: colors.text }]}
      />
      <Card style={styles.panelCard}>
        <ScrollView contentContainerStyle={styles.panel} showsVerticalScrollIndicator={false}>
          {body}
        </ScrollView>
      </Card>
    </View>
  );

  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: colors.background,
          paddingTop: insets.top + 12,
          paddingBottom: insets.bottom + 16,
        },
      ]}
    >
      <View style={styles.topRow}>
        {step > 0 ? (
          <IconButton icon={ArrowLeft01Icon} onPress={() => goTo(step - 1)} label={t("auth.back")} />
        ) : (
          <View style={styles.spacer} />
        )}
        <ServerUrlLink />
        <Pressable onPress={handleComplete} accessibilityRole="button" hitSlop={8} style={styles.skip}>
          <Text style={[styles.skipText, { color: colors.textMuted }]}>{t("auth.skip")}</Text>
        </Pressable>
      </View>

      <ScrollView
        ref={pager}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        bounces={false}
        onMomentumScrollEnd={onSettle}
        scrollEventThrottle={16}
        style={styles.pager}
      >
        {page(
          0,
          t("auth.obLangTag"),
          t("auth.obLangTitle"),
          <>
            <Image
              source={require("../assets/images/mesob logo ver.png")}
              style={styles.logo}
              accessibilityIgnoresInvertColors
            />
            <LetterMorph
              text={nativeLabel}
              textStyle={[styles.morph, { color: colors.text }]}
              style={styles.morphWrap}
            />
            <Text style={[styles.panelSub, { color: colors.textMuted }]}>{t("auth.obLangSub")}</Text>
            <GlideRadio
              options={LANGUAGES.map((l) => ({
                value: l.code,
                label: l.nativeLabel,
                description: l.label,
              }))}
              value={lang}
              onValueChange={(v) => setLang(v as Lang)}
              accessibilityLabel={t("settings.language")}
            />
          </>,
        )}
        {page(
          1,
          t("auth.obWelcomeTag"),
          t("auth.obWelcomeTitle"),
          <>
            <Text style={[styles.panelSub, { color: colors.textMuted }]}>{t("auth.obWelcomeSub")}</Text>
            {row(UserMultiple02Icon, t("auth.iqubTitle"), t("auth.iqubDesc"))}
            {row(Shield02Icon, t("auth.iddirTitle"), t("auth.iddirDesc"))}
            {row(MoneySend01Icon, t("auth.sendTitle"), t("auth.sendDesc"))}
            {row(CreditCardIcon, t("auth.loansTitle"), t("auth.loansDesc"))}
          </>,
        )}
        {page(
          2,
          t("auth.obPermTag"),
          t("auth.obPermTitle"),
          <>
            <Image
              source={require("../assets/images/mesob_safe.png")}
              style={styles.safeImage}
              accessibilityIgnoresInvertColors
            />
            <Text style={[styles.panelSub, { color: colors.textMuted }]}>{t("auth.obPermSub")}</Text>
            <View style={[styles.row, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}>
              <View style={[styles.rowIcon, { backgroundColor: colors.azureSoft }]}>
                <HugeiconsIcon icon={Notification01Icon} size={20} color={colors.azure} strokeWidth={1.8} />
              </View>
              <View style={styles.rowText}>
                <PulseToggle
                  value={permissions.notifications}
                  onValueChange={(v) => togglePermission("notifications", v)}
                  label={t("auth.notifTitle")}
                  description={t("auth.notifDesc")}
                />
              </View>
            </View>
            <View style={[styles.row, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}>
              <View style={[styles.rowIcon, { backgroundColor: colors.azureSoft }]}>
                <HugeiconsIcon icon={ContactBookIcon} size={20} color={colors.azure} strokeWidth={1.8} />
              </View>
              <View style={styles.rowText}>
                <PulseToggle
                  value={permissions.contacts}
                  onValueChange={(v) => togglePermission("contacts", v)}
                  label={t("auth.contactsTitle")}
                  description={t("auth.contactsDesc")}
                />
              </View>
            </View>
          </>,
        )}
      </ScrollView>

      <View style={styles.footer}>
        <PageDots
          count={3}
          index={step}
          variant="expand"
          onPageChange={goTo}
          accessibilityLabel={t("auth.stepLabel", { current: step + 1, total: 3 })}
        />
        <View style={styles.submit}>
          <StatusButton
            status="idle"
            onPress={() => (last ? handleComplete() : goTo(step + 1))}
            successLabel={t("common.done")}
            errorLabel={t("common.retry")}
          >
            {t(last ? "auth.allowContinue" : "auth.continue")}
          </StatusButton>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topRow: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 20,
  },
  spacer: { width: 44 },
  skip: { paddingVertical: 8, paddingHorizontal: 4 },
  skipText: { fontSize: 15, fontWeight: "700", textDecorationLine: "underline" },
  pager: { flex: 1 },
  page: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 18 },
  tag: { fontSize: 12, fontWeight: "800", letterSpacing: 1.4, textTransform: "uppercase" },
  title: {
    fontSize: 30, lineHeight: 36, fontWeight: "800",
    letterSpacing: -0.7, marginTop: 8, marginBottom: 18,
  },
  panelCard: { flex: 1, padding: 0, overflow: "hidden" },
  panel: { padding: 18, gap: 12 },
  logo: { width: 64, height: 64, resizeMode: "contain", alignSelf: "center" },
  morphWrap: { alignSelf: "center" },
  morph: { fontSize: 30, fontWeight: "800", letterSpacing: -0.5 },
  panelSub: { fontSize: 14, lineHeight: 20, textAlign: "center", marginBottom: 4 },
  safeImage: { width: "100%", height: 150, resizeMode: "contain" },
  row: {
    flexDirection: "row", alignItems: "center", gap: 12,
    borderWidth: 1, borderRadius: 18, padding: 14,
  },
  rowIcon: {
    width: 42, height: 42, borderRadius: 14,
    alignItems: "center", justifyContent: "center",
  },
  rowText: { flex: 1 },
  rowTitle: { fontSize: 15, fontWeight: "700" },
  rowDesc: { fontSize: 13, lineHeight: 18, marginTop: 2 },
  footer: { paddingHorizontal: 20, gap: 16, alignItems: "center" },
  submit: { alignSelf: "stretch" },
});
