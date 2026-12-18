/**
 * Mesob component layer on Kinetik tokens — shared by user + agent apps.
 * Hugeicons only. No hard-coded colours: everything reads useKinetikTheme().
 */
import { useState, type ReactNode } from "react";
import {
  ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type RefreshControlProps, type StyleProp, type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react-native";
import { ArrowLeft01Icon, ArrowRight01Icon, GlobeIcon, UserIcon } from "@hugeicons/core-free-icons";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { ThemeSwitch } from "../kinetik/theme-switch";
import { useMesobScheme } from "../../theme/mesob";
import { LANGUAGES, useLanguageStore, useT, type Lang } from "../../i18n";
import {
  normalizeGatewayUrl, setGatewayUrl, testGatewayConnection, useGatewayUrl,
} from "../../lib/gateway";
import { useToast } from "../kinetik/toast-stack";
import { fontFamilyForWeight } from "../../theme/fonts";

export { ToastProvider, useToast } from "../kinetik/toast-stack";
export { PinPad, PinDots, isWeakPin } from "./pin-pad";
export { PaySuccessConfetti, usePaySuccessConfetti } from "./pay-success-confetti";

/** Plain surface card on Kinetik tokens. */
export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors } = useKinetikTheme();
  return (
    <View style={[{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 20, padding: 16 }, style]}>
      {children}
    </View>
  );
}

/** Bottom padding so floating Liquid Tabs never cover content. */
export const TAB_BAR_CLEARANCE = 104;

export function Screen({
  children, scroll = true, refreshControl, style, contentStyle, topInset = true,
}: {
  children: ReactNode;
  scroll?: boolean;
  refreshControl?: React.ReactElement<RefreshControlProps>;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  topInset?: boolean;
}) {
  const { colors } = useKinetikTheme();
  const insets = useSafeAreaInsets();
  const padTop = topInset ? insets.top + 12 : 12;
  if (!scroll) {
    return (
      <View style={[{
        flex: 1, backgroundColor: colors.background, paddingTop: padTop,
        paddingHorizontal: 20, paddingBottom: insets.bottom + 16,
      }, style]}>
        {children}
      </View>
    );
  }
  return (
    <ScrollView
      style={[{ flex: 1, backgroundColor: colors.background }, style]}
      contentContainerStyle={[
        { paddingTop: padTop, paddingHorizontal: 20, paddingBottom: insets.bottom + TAB_BAR_CLEARANCE },
        contentStyle,
      ]}
      showsVerticalScrollIndicator={false}
      refreshControl={refreshControl}
    >
      {children}
    </ScrollView>
  );
}

/**
 * Full-width primary action (Continue / Submit / Pay). StatusButton sizes
 * itself to its label, so screens that need a true full-width footer
 * action use this; loading swaps the label for a spinner in place.
 */
export function PrimaryActionButton({
  label, onPress, disabled, loading, style,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useKinetikTheme();
  const off = !!disabled || !!loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: off, busy: !!loading }}
      style={({ pressed }) => [
        styles.primaryAction,
        {
          backgroundColor: colors.ember,
          opacity: disabled && !loading ? 0.45 : pressed ? 0.88 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colors.onEmber} />
      ) : (
        <Text style={[styles.primaryActionText, { color: colors.onEmber }]} numberOfLines={1}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

export type PageHeaderProps = {
  /** Page title. Omit only when the page body owns a big title (auth/deck flows). */
  title?: string;
  subtitle?: string;
  /** Shows the standard 44pt back button. */
  onBack?: () => void;
  /** Accessible back label; defaults to the translated "Back". */
  backLabel?: string;
  /** Optional right-hand action (icon button, pill…). Same row height. */
  right?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

/**
 * THE page navigation header for every user (and agent) page:
 * [back 44] title/subtitle [right], one size and spacing everywhere.
 * Do not hand-roll back rows — use this. `Header` is a legacy alias.
 */
export function PageHeader({ title, subtitle, onBack, backLabel, right, style }: PageHeaderProps) {
  const { colors } = useKinetikTheme();
  const t = useT();
  const lang = useLanguageStore((s) => s.lang);
  return (
    <View style={[styles.header, style]}>
      {onBack ? (
        <Pressable onPress={onBack} accessibilityRole="button"
          accessibilityLabel={backLabel ?? t("auth.back")}
          style={[styles.iconBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <HugeiconsIcon icon={ArrowLeft01Icon} size={20} color={colors.text} strokeWidth={1.8} />
        </Pressable>
      ) : null}
      <View style={{ flex: 1 }}>
        {title ? (
          <Text
            accessibilityRole="header"
            style={[styles.headerTitle, { color: colors.text, fontFamily: fontFamilyForWeight(800, lang) }]}
            numberOfLines={1}
          >
            {title}
          </Text>
        ) : null}
        {subtitle ? <Text style={[styles.headerSub, { color: colors.textMuted }]} numberOfLines={1}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

/** Legacy alias — same component. Prefer PageHeader in new code. */
export const Header = PageHeader;

export function IconButton({
  icon, onPress, label, badge,
}: {
  icon: IconSvgElement; onPress: () => void; label: string; badge?: ReactNode;
}) {
  const { colors } = useKinetikTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label}
      style={[styles.iconBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <HugeiconsIcon icon={icon} size={21} color={colors.text} strokeWidth={1.7} />
      {badge}
    </Pressable>
  );
}

export function SectionTitle({
  title, actionLabel, onAction,
}: {
  title: string; actionLabel?: string; onAction?: () => void;
}) {
  const { colors } = useKinetikTheme();
  return (
    <View style={styles.sectionRow}>
      <Text style={[styles.sectionTitle, { color: colors.text }]}>{title}</Text>
      {actionLabel && onAction ? (
        <Pressable onPress={onAction} accessibilityRole="button" style={styles.sectionAction}>
          <Text style={[styles.sectionActionText, { color: colors.azure }]}>{actionLabel}</Text>
          <HugeiconsIcon icon={ArrowRight01Icon} size={14} color={colors.azure} strokeWidth={2.2} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** User avatar: Hugeicons user icon — never initials or phone digits. */
export function Avatar({ name, size = 44 }: { name?: string; size?: number }) {
  const { colors } = useKinetikTheme();
  return (
    <View
      accessible
      accessibilityLabel={name}
      style={{
        width: size, height: size, borderRadius: size / 2, alignItems: "center", justifyContent: "center",
        backgroundColor: colors.azureSoft, borderWidth: 1, borderColor: colors.border,
      }}
    >
      <HugeiconsIcon icon={UserIcon} size={size * 0.52} color={colors.azure} strokeWidth={1.8} />
    </View>
  );
}

export function StatusPill({ label, tone = "neutral" }: { label: string; tone?: "success" | "warning" | "danger" | "neutral" }) {
  const { colors } = useKinetikTheme();
  const fg = tone === "success" ? colors.success : tone === "warning" ? colors.warning : tone === "danger" ? colors.danger : colors.textMuted;
  return (
    <View style={[styles.pill, { backgroundColor: colors.surfaceSunken }]}>
      <View style={[styles.pillDot, { backgroundColor: fg }]} />
      <Text style={[styles.pillText, { color: fg }]}>{label}</Text>
    </View>
  );
}

export function MesobRow({
  icon, title, subtitle, trailing, onPress, iconColor, iconBg,
}: {
  icon?: IconSvgElement; title: string; subtitle?: string; trailing?: ReactNode;
  onPress?: () => void; iconColor?: string; iconBg?: string;
}) {
  const { colors } = useKinetikTheme();
  const body = (
    <>
      {icon ? (
        <View style={[styles.rowIcon, { backgroundColor: iconBg ?? colors.azureSoft }]}>
          <HugeiconsIcon icon={icon} size={20} color={iconColor ?? colors.azure} strokeWidth={1.8} />
        </View>
      ) : null}
      <View style={{ flex: 1 }}>
        <Text style={[styles.rowTitle, { color: colors.text }]} numberOfLines={1}>{title}</Text>
        {subtitle ? <Text style={[styles.rowSub, { color: colors.textMuted }]} numberOfLines={1}>{subtitle}</Text> : null}
      </View>
      {trailing}
      {onPress && !trailing ? <HugeiconsIcon icon={ArrowRight01Icon} size={16} color={colors.textSubtle} strokeWidth={2} /> : null}
    </>
  );
  const style = [styles.row, { backgroundColor: colors.surface, borderColor: colors.border }];
  return onPress ? (
    <Pressable onPress={onPress} accessibilityRole="button" style={style}>{body}</Pressable>
  ) : (
    <View style={style}>{body}</View>
  );
}

/** Ethiopian phone field: fixed +251, 9-digit national number (9xxxxxxxx / 7xxxxxxxx). */
export function PhoneField({
  value, onChangeText, label, error, autoFocus,
}: {
  value: string; onChangeText: (national: string) => void; label: string; error?: string; autoFocus?: boolean;
}) {
  const { colors } = useKinetikTheme();
  const digits = value.replace(/\D/g, "").replace(/^251/, "").replace(/^0/, "").slice(0, 9);
  const grouped = [digits.slice(0, 3), digits.slice(3, 6), digits.slice(6, 9)].filter(Boolean).join(" ");
  return (
    <View>
      <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>{label}</Text>
      <View style={[styles.phoneWrap, {
        backgroundColor: colors.surface,
        borderColor: error ? colors.danger : colors.border,
      }]}>
        <Text style={[styles.phonePrefix, { color: colors.text }]}>+251</Text>
        <View style={[styles.phoneDivider, { backgroundColor: colors.border }]} />
        <TextInput
          value={grouped}
          onChangeText={(txt) => onChangeText(txt.replace(/\D/g, "").slice(0, 9))}
          keyboardType="phone-pad"
          placeholder="9XX XXX XXX"
          placeholderTextColor={colors.textSubtle}
          autoFocus={autoFocus}
          accessibilityLabel={label}
          style={[styles.phoneInput, { color: colors.text }]}
        />
      </View>
      {error ? <Text style={[styles.fieldError, { color: colors.danger }]}>{error}</Text> : null}
    </View>
  );
}
export const isValidEthiopianMobile = (national: string) => /^[79]\d{8}$/.test(national.replace(/\D/g, ""));
export const toMsisdn = (national: string) => `+251${national.replace(/\D/g, "").slice(-9)}`;

export function ThemeRow() {
  const t = useT();
  const { scheme, setScheme } = useMesobScheme();
  const { colors } = useKinetikTheme();
  return (
    <View style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Text style={[styles.rowTitle, { flex: 1, color: colors.text }]}>{t("settings.darkMode")}</Text>
      <ThemeSwitch value={scheme} onValueChange={setScheme} accessibilityLabel={t("settings.darkMode")} />
    </View>
  );
}

export function LanguagePicker() {
  const t = useT();
  const lang = useLanguageStore((s) => s.lang);
  const setLang = useLanguageStore((s) => s.setLang);
  const { colors } = useKinetikTheme();
  return (
    <View style={[styles.langCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.langHead}>
        <HugeiconsIcon icon={GlobeIcon} size={19} color={colors.azure} strokeWidth={1.8} />
        <Text style={[styles.rowTitle, { color: colors.text }]}>{t("settings.language")}</Text>
      </View>
      <View style={styles.langRow}>
        {LANGUAGES.map((l) => {
          const active = l.code === lang;
          return (
            <Pressable
              key={l.code}
              onPress={() => setLang(l.code as Lang)}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
              accessibilityLabel={l.label}
              style={[styles.langChip, {
                backgroundColor: active ? colors.ember : colors.surfaceSunken,
                borderColor: active ? colors.ember : colors.border,
              }]}
            >
              <Text style={[styles.langChipText, { color: active ? colors.onEmber : colors.text }]}>
                {l.nativeLabel}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Runtime gateway URL: point the app at the Mac Docker gateway over LAN. */
export function ServerUrlSetting() {
  const t = useT();
  const toast = useToast();
  const { colors } = useKinetikTheme();
  const current = useGatewayUrl();
  const [draft, setDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState<"save" | "test" | null>(null);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const value = draft ?? current;

  const save = async () => {
    const normalized = normalizeGatewayUrl(value);
    if (!normalized) {
      setStatus({ ok: false, text: t("settings.serverInvalid") });
      return;
    }
    setBusy("save");
    try {
      await setGatewayUrl(normalized);
      setDraft(null);
      setStatus(null);
      toast.show({ title: t("settings.serverSaved"), description: normalized, tone: "success" });
    } finally {
      setBusy(null);
    }
  };

  const test = async () => {
    setBusy("test");
    setStatus(null);
    try {
      const result = await testGatewayConnection(value);
      setStatus({
        ok: result.ok,
        text: result.ok
          ? `${t("settings.serverOk")} (${result.status})`
          : `${t("settings.serverFail")}${result.error ? `: ${result.error}` : result.status ? ` (${result.status})` : ""}`,
      });
    } finally {
      setBusy(null);
    }
  };

  const reset = async () => {
    await setGatewayUrl(null);
    setDraft(null);
    setStatus(null);
    toast.show({ title: t("settings.serverSaved"), tone: "neutral" });
  };

  const btn = (label: string, onPress: () => void, primary = false, disabled = false) => (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[styles.serverBtn, {
        backgroundColor: primary ? colors.ember : colors.surfaceSunken,
        borderColor: primary ? colors.ember : colors.border,
        opacity: disabled ? 0.55 : 1,
      }]}
    >
      <Text style={[styles.serverBtnText, { color: primary ? colors.onEmber : colors.text }]}>{label}</Text>
    </Pressable>
  );

  return (
    <View style={[styles.langCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.langHead}>
        <HugeiconsIcon icon={GlobeIcon} size={19} color={colors.azure} strokeWidth={1.8} />
        <Text style={[styles.rowTitle, { color: colors.text }]}>{t("settings.serverUrl")}</Text>
      </View>
      <Text style={[styles.serverHint, { color: colors.textMuted }]}>{t("settings.serverUrlHint")}</Text>
      <Text style={[styles.serverCurrent, { color: colors.textMuted }]}>
        {t("settings.serverCurrent")}: {current}
      </Text>
      <TextInput
        value={value}
        onChangeText={setDraft}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        placeholder="http://192.168.1.10:8000"
        placeholderTextColor={colors.textSubtle}
        accessibilityLabel={t("settings.serverUrl")}
        style={[styles.serverInput, {
          backgroundColor: colors.surfaceSunken, borderColor: colors.border, color: colors.text,
        }]}
      />
      {status ? (
        <Text style={[styles.serverStatus, { color: status.ok ? colors.success : colors.danger }]}>
          {status.text}
        </Text>
      ) : null}
      <View style={styles.serverBtnRow}>
        {btn(t("settings.serverSave"), save, true, busy != null)}
        {btn(busy === "test" ? t("common.loading") : t("settings.serverTest"), test, false, busy != null)}
        {btn(t("settings.serverReset"), reset, false, busy != null)}
      </View>
    </View>
  );
}

/**
 * Pre-login entry to the Server URL setting: small link showing the current
 * host, opens a sheet with the full setting. Used on login/register/
 * onboarding so the gateway can be set before any auth call.
 */
export function ServerUrlLink() {
  const t = useT();
  const { colors } = useKinetikTheme();
  const current = useGatewayUrl();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={t("settings.serverUrl")}
        hitSlop={8}
        style={styles.serverLink}
      >
        <HugeiconsIcon icon={GlobeIcon} size={16} color={colors.azure} strokeWidth={1.8} />
        <Text style={[styles.serverLinkText, { color: colors.azure }]} numberOfLines={1}>
          {t("settings.serverUrl")}: {current.replace(/^https?:\/\//, "")}
        </Text>
      </Pressable>
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.sheetBackdrop} onPress={() => setOpen(false)} accessibilityLabel={t("common.done")} />
        <View style={[styles.sheet, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <ServerUrlSetting />
          <Pressable
            onPress={() => setOpen(false)}
            accessibilityRole="button"
            accessibilityLabel={t("common.done")}
            style={[styles.sheetDone, { backgroundColor: colors.ember }]}
          >
            <Text style={[styles.serverBtnText, { color: colors.onEmber }]}>{t("common.done")}</Text>
          </Pressable>
        </View>
      </Modal>
    </>
  );
}

export function formatETB(minor: number, decimals = 2): string {
  return (Number(minor || 0) / 100).toLocaleString("en-US", {
    minimumFractionDigits: decimals, maximumFractionDigits: decimals,
  });
}

const styles = StyleSheet.create({
  primaryAction: {
    alignSelf: "stretch", width: "100%", minHeight: 56, borderRadius: 18,
    alignItems: "center", justifyContent: "center", paddingHorizontal: 20,
  },
  primaryActionText: { fontSize: 16, fontWeight: "800", letterSpacing: -0.2 },
  header: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 16, minHeight: 44 },
  headerTitle: { fontSize: 22, fontWeight: "800", letterSpacing: -0.4 },
  headerSub: { fontSize: 13, marginTop: 2 },
  iconBtn: {
    width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center",
    borderWidth: 1,
  },
  sectionRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 26, marginBottom: 12 },
  sectionTitle: { fontSize: 17, fontWeight: "800", letterSpacing: -0.3 },
  sectionAction: { flexDirection: "row", alignItems: "center", gap: 2, paddingVertical: 6, paddingLeft: 12 },
  sectionActionText: { fontSize: 13, fontWeight: "700" },
  pill: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  pillDot: { width: 7, height: 7, borderRadius: 4 },
  pillText: { fontSize: 11, fontWeight: "700" },
  row: {
    flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 18,
    borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12, minHeight: 56,
  },
  rowIcon: { width: 40, height: 40, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  rowTitle: { fontSize: 15, fontWeight: "700" },
  rowSub: { fontSize: 12.5, marginTop: 2 },
  fieldLabel: { fontSize: 13, fontWeight: "700", marginBottom: 8 },
  phoneWrap: {
    flexDirection: "row", alignItems: "center", borderRadius: 16, borderWidth: 1,
    paddingHorizontal: 14, minHeight: 56,
  },
  phonePrefix: { fontSize: 16, fontWeight: "800" },
  phoneDivider: { width: 1, height: 26, marginHorizontal: 12 },
  phoneInput: { flex: 1, fontSize: 17, fontWeight: "600", letterSpacing: 0.6, paddingVertical: 14 },
  fieldError: { fontSize: 12.5, marginTop: 6, fontWeight: "600" },
  langCard: { borderRadius: 18, borderWidth: 1, padding: 14, gap: 12 },
  langHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  langRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  langChip: { borderRadius: 999, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 9 },
  langChipText: { fontSize: 13.5, fontWeight: "700" },
  serverHint: { fontSize: 12.5, lineHeight: 17 },
  serverCurrent: { fontSize: 12.5, fontWeight: "600" },
  serverInput: {
    borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12,
    fontSize: 15, fontWeight: "600",
  },
  serverStatus: { fontSize: 13, fontWeight: "700" },
  serverBtnRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  serverBtn: { borderRadius: 999, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 9 },
  serverBtnText: { fontSize: 13.5, fontWeight: "700" },
  serverLink: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 6, paddingVertical: 10,
  },
  serverLinkText: { fontSize: 13.5, fontWeight: "700", flexShrink: 1 },
  sheetBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)" },
  sheet: {
    borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1,
    padding: 20, paddingBottom: 36, gap: 14,
  },
  sheetDone: { borderRadius: 999, paddingVertical: 13, alignItems: "center" },
});
