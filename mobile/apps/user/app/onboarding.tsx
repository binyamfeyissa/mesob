import { useState, type ReactNode } from "react";
import { Image, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Notifications from "expo-notifications";
import * as Contacts from "expo-contacts";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react-native";
import {
  ContactBookIcon, CreditCardIcon, ReceiptTextIcon,
  Notification01Icon, Shield02Icon, UserMultiple02Icon,
} from "@hugeicons/core-free-icons";
import { useOnboardingStore } from "../../../src/lib/onboardingStore";
import { useKinetikTheme } from "../../../src/lib/kinetik/tokens/theme";
import { LANGUAGES, useLanguageStore, useT, type Lang } from "../../../src/i18n";
import { ServerUrlLink } from "../../../src/components/mesob";
import { GlideRadio } from "../../../src/components/kinetik/glide-radio";
import { LetterMorph } from "../../../src/components/kinetik/letter-morph";
import { Onboarding } from "../../../src/components/kinetik/onboarding";
import { PulseToggle } from "../../../src/components/kinetik/pulse-toggle";
import { ThemeSwitch } from "../../../src/components/kinetik/theme-switch";
import { useMesobScheme } from "../../../src/theme/mesob";

/**
 * Kinetik Onboarding template (kinetik-ui.dev/components/onboarding):
 * paged slides, each = rounded illustration Panel + scroll-following
 * progress Track + tag chip + WordCascade title, PressJelly footer
 * button (Continue -> Allow & continue) with a quiet Skip link.
 * Adapted: slide 1 language-first (LetterMorph + GlideRadio inside the
 * Panel), slide 2 services, slide 3 real permission toggles inside the
 * Panel. Server URL + Theme Switch sit in a slim bar above the template
 * so both are reachable pre-login on every slide.
 * Permission and completion errors never crash: try/catch, navigate in
 * finally.
 */
export default function OnboardingScreen() {
  const t = useT();
  const { colors } = useKinetikTheme();
  const { scheme, setScheme } = useMesobScheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const completeOnboarding = useOnboardingStore((s) => s.completeOnboarding);
  const lang = useLanguageStore((s) => s.lang);
  const setLang = useLanguageStore((s) => s.setLang);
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

  const permRow = (
    icon: IconSvgElement,
    field: "notifications" | "contacts",
    title: string,
    desc: string,
  ) => (
    <View style={[styles.row, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}>
      <View style={[styles.rowIcon, { backgroundColor: colors.azureSoft }]}>
        <HugeiconsIcon icon={icon} size={20} color={colors.azure} strokeWidth={1.8} />
      </View>
      <View style={styles.rowText}>
        <PulseToggle
          value={permissions[field]}
          onValueChange={(v) => togglePermission(field, v)}
          label={title}
          description={desc}
        />
      </View>
    </View>
  );

  const panel = (body: ReactNode) => (
    <ScrollView contentContainerStyle={styles.panel} showsVerticalScrollIndicator={false}>
      {body}
    </ScrollView>
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        <ThemeSwitch
          value={scheme}
          onValueChange={setScheme}
          accessibilityLabel={t("settings.darkMode")}
        />
        <ServerUrlLink />
      </View>
      <Onboarding
        slides={[
          {
            key: "language",
            tag: t("auth.obLangTag"),
            title: t("auth.obLangTitle"),
            visual: () =>
              panel(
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
                  <Text style={[styles.panelSub, { color: colors.textMuted }]}>
                    {t("auth.obLangSub")}
                  </Text>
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
              ),
          },
          {
            key: "welcome",
            tag: t("auth.obWelcomeTag"),
            title: t("auth.obWelcomeTitle"),
            visual: () =>
              panel(
                <>
                  <Text style={[styles.panelSub, { color: colors.textMuted }]}>
                    {t("auth.obWelcomeSub")}
                  </Text>
                  {row(UserMultiple02Icon, t("auth.iqubTitle"), t("auth.iqubDesc"))}
                  {row(Shield02Icon, t("auth.iddirTitle"), t("auth.iddirDesc"))}
                  {row(ReceiptTextIcon, t("money.payBills"), t("money.payBillsSub"))}
                  {row(CreditCardIcon, t("auth.loansTitle"), t("auth.loansDesc"))}
                </>,
              ),
          },
          {
            key: "permissions",
            tag: t("auth.obPermTag"),
            title: t("auth.obPermTitle"),
            visual: () =>
              panel(
                <>
                  <Image
                    source={require("../assets/images/mesob_safe.png")}
                    style={styles.safeImage}
                    accessibilityIgnoresInvertColors
                  />
                  <Text style={[styles.panelSub, { color: colors.textMuted }]}>
                    {t("auth.obPermSub")}
                  </Text>
                  {permRow(Notification01Icon, "notifications", t("auth.notifTitle"), t("auth.notifDesc"))}
                  {permRow(ContactBookIcon, "contacts", t("auth.contactsTitle"), t("auth.contactsDesc"))}
                </>,
              ),
          },
        ]}
        onFinish={handleComplete}
        onSkip={handleComplete}
        nextLabel={t("auth.continue")}
        finishLabel={t("auth.allowContinue")}
        skipLabel={t("auth.skip")}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 20, paddingBottom: 4,
  },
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
});
