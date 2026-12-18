/**
 * Profile — Kinetik Profile template structure: avatar in a turning
 * blue/gold ring, real stat tiles, grouped settings cards (not a flat
 * list). Real data only: GET /identity/me (thin: may omit name/tier),
 * PATCH /identity/me/language, POST /identity/pin/change,
 * POST /identity/kyc/upgrade, POST /identity/logout.
 * Theme Switch: the WHOLE row is the press target (before, only the
 * 48pt icon was pressable and tapping the label/row did nothing);
 * choice persists via useThemeStore -> AsyncStorage.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView,
  StyleSheet, Text, TextInput, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Animated, {
  Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming,
} from "react-native-reanimated";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react-native";
import {
  ArrowRight01Icon, Calendar01Icon, HelpCircleIcon, InformationCircleIcon,
  Invoice01Icon, LockIcon, Moon02Icon, Notification01Icon, ShieldUserIcon, Sun01Icon,
} from "@hugeicons/core-free-icons";
import { apiFetch, clearAccessToken } from "../../api/client";
import { useAuthStore } from "../../lib/authStore";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { useReduceMotion } from "../../lib/kinetik/hooks/use-reduce-motion";
import { NoticeBar } from "../../components/kinetik/notice-bar";
import { type ButtonStatus } from "../../components/kinetik/status-button";
import { ThemeSwitch } from "../../components/kinetik/theme-switch";
import { TwoStepButton } from "../../components/kinetik/two-step-button";
import { MonthCalendar } from "../../components/kinetik/month-calendar";
import { TipBubble } from "../../components/kinetik/tip-bubble";
import {
  Header, LanguagePicker, PinDots, PinPad, PrimaryActionButton, Screen,
  ServerUrlSetting, StatusPill, TAB_BAR_CLEARANCE, isWeakPin, useToast,
} from "../../components/mesob";
import { EntriesSkeleton } from "../wallet/TransactionList";
import { TextField } from "../payments/PaymentFlow";
import { useMesobScheme } from "../../theme/mesob";
import { LANGUAGES, useLanguageStore, useT } from "../../i18n";

interface ProfileResponse {
  data: {
    user_id?: string;
    msisdn?: string;
    kyc_tier?: number;
    preferred_lang?: string;
    fan_masked?: string;
    status?: string;
    full_name?: string;
  };
}

type SubView = "main" | "pin" | "kyc";

/**
 * Real initials from the real name. With no name on file the avatar
 * shows the last two phone digits — never "+" from "+251...".
 */
export function avatarInitials(fullName: string, msisdn: string): string {
  const words = fullName.trim().split(/\s+/).filter((w) => /[^\d+]/.test(w));
  if (words.length > 0) {
    return words.slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  }
  const digits = msisdn.replace(/\D/g, "");
  return digits.length >= 2 ? digits.slice(-2) : "M";
}

export function ProfileScreen() {
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const { colors } = useKinetikTheme();
  const { user, logout } = useAuthStore();
  const queryClient = useQueryClient();
  const lang = useLanguageStore((s) => s.lang);
  const { scheme, toggleScheme } = useMesobScheme();

  const [subView, setSubView] = useState<SubView>("main");
  const [loggingOut, setLoggingOut] = useState(false);

  const profileQuery = useQuery({
    queryKey: ["profile"],
    queryFn: () => apiFetch<ProfileResponse>("/identity/me"),
  });
  const profile = profileQuery.data?.data;
  const msisdn = profile?.msisdn || user?.msisdn || "";
  const fullName = profile?.full_name?.trim() || "";
  // Tier only when the server/session actually reports one (>0).
  const tier = profile?.kyc_tier ?? (user && user.kycTier > 0 ? user.kycTier : undefined);
  const langLabel = LANGUAGES.find((l) => l.code === lang)?.nativeLabel ?? lang;

  // LanguagePicker changes the app language locally; also save it server-side.
  const firstLang = useRef(true);
  useEffect(() => {
    if (firstLang.current) { firstLang.current = false; return; }
    apiFetch("/identity/me/language", { method: "PATCH", body: JSON.stringify({ lang }) })
      .then(() => {
        queryClient.invalidateQueries({ queryKey: ["profile"] });
        toast.show({ title: t("profile.languageSaved"), tone: "success" });
      })
      .catch(() => toast.show({ title: t("profile.languageFailed"), tone: "warning" }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  const doLogout = async () => {
    setLoggingOut(true);
    try {
      await apiFetch("/identity/logout", { method: "POST" });
    } catch { /* local logout still applies */ }
    clearAccessToken();
    logout();
  };

  if (subView === "pin") return <ChangePin onBack={() => setSubView("main")} />;
  if (subView === "kyc") {
    return <KycUpgrade tier={tier} initialName={fullName} onBack={() => setSubView("main")} />;
  }

  return (
    <Screen refreshControl={
      <RefreshControl refreshing={profileQuery.isRefetching}
        onRefresh={() => profileQuery.refetch()} tintColor={colors.azure} />
    }>
      {/* Hero: turning-ring avatar, name, phone, KYC tier (template head). */}
      {profileQuery.isLoading ? (
        <EntriesSkeleton rows={2} />
      ) : (
        <View style={styles.hero}>
          <RingAvatar initials={avatarInitials(fullName, msisdn)} />
          {fullName ? (
            <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>{fullName}</Text>
          ) : null}
          <Text
            style={[fullName ? styles.phone : styles.name, { color: fullName ? colors.textMuted : colors.text }]}
            numberOfLines={1}
          >
            {msisdn || "—"}
          </Text>
          <StatusPill
            label={tier != null
              ? `${t("profile.kyc")} · ${t("profile.kycTier", { tier })}`
              : t("profile.kycUnknown")}
            tone={tier != null ? "success" : "neutral"}
          />
        </View>
      )}
      {profileQuery.isError ? (
        <View style={{ marginTop: 12 }}>
          <NoticeBar tone="neutral" messages={[{ text: t("profile.loadError") }]} />
        </View>
      ) : null}

      {/* Real stat tiles: tier, language, appearance. Nothing invented. */}
      <View style={styles.tiles}>
        <StatTile
          label={t("profile.kyc")}
          value={tier != null ? t("profile.kycTier", { tier }) : "—"}
        />
        <StatTile label={t("settings.language")} value={langLabel} />
        <StatTile
          label={t("settings.darkMode")}
          value={scheme === "dark" ? t("profile.themeDark") : t("profile.themeLight")}
        />
      </View>

      <GroupTitle>{t("profile.security")}</GroupTitle>
      <Group>
        <GroupRow
          icon={ShieldUserIcon}
          title={t("profile.kyc")}
          subtitle={t("profile.kycSub")}
          trailing={tier != null
            ? <Text style={{ color: colors.textMuted, fontWeight: "700" }}>{t("profile.kycTier", { tier })}</Text>
            : undefined}
          onPress={() => setSubView("kyc")}
        />
        <Divider />
        <GroupRow
          icon={LockIcon}
          title={t("profile.changePin")}
          subtitle={t("profile.changePinSub")}
          onPress={() => setSubView("pin")}
        />
      </Group>

      <GroupTitle>{t("profile.preferences")}</GroupTitle>
      <Group>
        {/* Whole row toggles; the switch itself is the visual. */}
        <Pressable
          onPress={toggleScheme}
          accessibilityRole="switch"
          accessibilityLabel={t("settings.darkMode")}
          accessibilityState={{ checked: scheme === "dark" }}
          style={({ pressed }) => [styles.groupRow, { opacity: pressed ? 0.75 : 1 }]}
        >
          <View style={[styles.rowIcon, { backgroundColor: colors.iceSoft }]}>
            <HugeiconsIcon
              icon={scheme === "dark" ? Moon02Icon : Sun01Icon}
              size={20}
              color={colors.ice}
              strokeWidth={1.8}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.rowTitle, { color: colors.text }]}>{t("settings.darkMode")}</Text>
            <Text style={[styles.rowSub, { color: colors.textMuted }]}>
              {scheme === "dark" ? t("profile.themeDark") : t("profile.themeLight")}
            </Text>
          </View>
          <View pointerEvents="none">
            <ThemeSwitch
              value={scheme}
              onValueChange={() => toggleScheme()}
              accessibilityLabel={t("settings.darkMode")}
            />
          </View>
        </Pressable>
        <Divider />
        <View style={styles.groupPad}>
          <LanguagePicker />
          <Text style={[styles.hint, { color: colors.textMuted }]}>{t("profile.languageSub")}</Text>
        </View>
        <Divider />
        <View style={styles.groupPad}>
          <ServerUrlSetting />
        </View>
      </Group>

      <GroupTitle>{t("profile.support")}</GroupTitle>
      <Group>
        <GroupRow
          icon={Notification01Icon}
          title={t("profile.notifications")}
          subtitle={t("profile.notificationsSub")}
          onPress={() => router.push("/notifications" as never)}
        />
        <Divider />
        <GroupRow
          icon={Invoice01Icon}
          title={t("activity.statements")}
          subtitle={t("profile.statementsSub")}
          onPress={() => router.push("/statements" as never)}
        />
        <Divider />
        <GroupRow
          icon={HelpCircleIcon}
          title={t("profile.help")}
          subtitle={t("profile.helpSub")}
          onPress={() => router.push("/help" as never)}
        />
      </Group>

      <View style={{ marginTop: 28 }}>
        <TwoStepButton
          tone="danger"
          disabled={loggingOut}
          confirmLabel={t("profile.logoutConfirm")}
          cancelLabel={t("common.cancel")}
          onConfirm={doLogout}
        >
          {t("profile.logout")}
        </TwoStepButton>
        <Text style={[styles.hint, { color: colors.textMuted, textAlign: "center", marginTop: 10 }]}>
          {t("profile.logoutText")}
        </Text>
      </View>
    </Screen>
  );
}

/** Avatar inside a slowly turning blue/gold ring (Kinetik Profile head). */
function RingAvatar({ initials }: { initials: string }) {
  const { colors } = useKinetikTheme();
  const reduced = useReduceMotion();
  const turn = useSharedValue(0);
  useEffect(() => {
    if (reduced) return;
    turn.set(withRepeat(withTiming(360, { duration: 14000, easing: Easing.linear }), -1, false));
  }, [reduced, turn]);
  const ring = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.get()}deg` }] }));
  return (
    <View style={styles.avatarWrap}>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.ring,
          {
            borderTopColor: colors.azure,
            borderRightColor: colors.ice,
            borderBottomColor: colors.azureSoft,
            borderLeftColor: colors.iceSoft,
          },
          ring,
        ]}
      />
      <View style={[styles.avatar, { backgroundColor: colors.azureSoft, borderColor: colors.border }]}>
        <Text style={[styles.initials, { color: colors.azure }]}>{initials}</Text>
      </View>
    </View>
  );
}

function StatTile({ label, value }: { label: string; value: string }) {
  const { colors } = useKinetikTheme();
  return (
    <View style={[styles.tile, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Text style={[styles.tileValue, { color: colors.text }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={[styles.tileLabel, { color: colors.textMuted }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

function GroupTitle({ children }: { children: string }) {
  const { colors } = useKinetikTheme();
  return <Text style={[styles.groupTitle, { color: colors.text }]}>{children}</Text>;
}

function Group({ children }: { children: ReactNode }) {
  const { colors } = useKinetikTheme();
  return (
    <View style={[styles.group, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      {children}
    </View>
  );
}

function Divider() {
  const { colors } = useKinetikTheme();
  return <View style={[styles.divider, { backgroundColor: colors.border }]} />;
}

function GroupRow({
  icon, title, subtitle, trailing, onPress,
}: {
  icon: IconSvgElement;
  title: string;
  subtitle?: string;
  trailing?: ReactNode;
  onPress: () => void;
}) {
  const { colors } = useKinetikTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={({ pressed }) => [styles.groupRow, { opacity: pressed ? 0.75 : 1 }]}
    >
      <View style={[styles.rowIcon, { backgroundColor: colors.azureSoft }]}>
        <HugeiconsIcon icon={icon} size={20} color={colors.azure} strokeWidth={1.8} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.rowTitle, { color: colors.text }]} numberOfLines={1}>{title}</Text>
        {subtitle ? (
          <Text style={[styles.rowSub, { color: colors.textMuted }]} numberOfLines={1}>{subtitle}</Text>
        ) : null}
      </View>
      {trailing}
      <HugeiconsIcon icon={ArrowRight01Icon} size={16} color={colors.textSubtle} strokeWidth={2} />
    </Pressable>
  );
}

function ChangePin({ onBack }: { onBack: () => void }) {
  const t = useT();
  const toast = useToast();
  const { colors } = useKinetikTheme();
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [pins, setPins] = useState(["", "", ""]);
  const [error, setError] = useState<string | undefined>();
  const [shakeKey, setShakeKey] = useState(0);
  const [status, setStatus] = useState<ButtonStatus>("idle");

  const labels = [t("profile.currentPin"), t("profile.newPin"), t("profile.confirmPin")];
  const subs = [t("profile.changePinSub"), t("money.pinHint"), t("profile.confirmPin")];
  const current = pins[step] ?? "";
  const busy = status === "loading" || status === "success";

  const fail = (message: string) => {
    setError(message);
    setShakeKey((k) => k + 1);
  };

  const setCurrent = (pin: string) => {
    setError(undefined);
    setPins((p) => p.map((v, i) => (i === step ? pin : v)));
  };

  const next = async () => {
    if (current.length < 4) { fail(t("profile.pinTooShort")); return; }
    if (step === 1 && isWeakPin(current)) { fail(t("profile.pinWeak")); return; }
    if (step < 2) { setError(undefined); setStep((step + 1) as 1 | 2); return; }
    if (pins[1] !== pins[2]) {
      fail(t("profile.pinMismatch"));
      setPins([pins[0] ?? "", "", ""]);
      setStep(1);
      return;
    }
    setStatus("loading");
    try {
      await apiFetch("/identity/pin/change", {
        method: "POST",
        body: JSON.stringify({ old_pin: pins[0], new_pin: pins[1] }),
      });
      setStatus("success");
      toast.show({ title: t("profile.pinChanged"), description: t("profile.pinChangedSub"), tone: "success" });
      setTimeout(() => useAuthStore.getState().logout(), 900);
    } catch (e) {
      setStatus("error");
      fail(e instanceof Error ? e.message : t("profile.pinChangeFailed"));
      toast.show({
        title: t("profile.pinChangeFailed"),
        description: e instanceof Error ? e.message : undefined,
        tone: "danger",
      });
      setTimeout(() => setStatus("idle"), 1600);
    }
  };

  return (
    <Screen scroll={false} style={{ paddingBottom: insets.bottom + TAB_BAR_CLEARANCE }}>
      <Header title={t("profile.changePin")}
        onBack={step === 0 ? onBack : () => { setError(undefined); setStep((step - 1) as 0 | 1); }} />
      {/* Step segments: current / new / confirm */}
      <View style={styles.stepBar} accessibilityLabel={`${step + 1} / 3`}>
        {[0, 1, 2].map((i) => (
          <View
            key={i}
            style={[
              styles.stepSeg,
              { backgroundColor: i <= step ? colors.azure : colors.surfaceSunken },
            ]}
          />
        ))}
      </View>

      <View style={styles.pinHead}>
        <Text style={[styles.pinTitle, { color: colors.text }]}>{labels[step]}</Text>
        <Text style={[styles.pinSub, { color: colors.textMuted }]}>{subs[step]}</Text>
      </View>

      <PinDots length={6} filled={current.length} error={!!error} shakeKey={shakeKey} />
      <Text
        style={[styles.pinError, { color: colors.danger }]}
        accessibilityLiveRegion="polite"
      >
        {error ?? " "}
      </Text>

      <PinPad
        disabled={busy}
        deleteLabel={t("money.deleteDigit")}
        onDigit={(d) => setCurrent(current.length < 6 ? current + d : current)}
        onDelete={() => setCurrent(current.slice(0, -1))}
      />

      <View style={{ flex: 1 }} />
      <PrimaryActionButton
        label={status === "success"
          ? t("money.done")
          : step < 2 ? t("money.continue") : t("profile.changePin")}
        onPress={next}
        disabled={current.length < 4 || status === "success"}
        loading={status === "loading"}
      />
    </Screen>
  );
}

/** Group FAN digits in fours for checking: 1234 5678 9012. */
export function groupFan(digits: string): string {
  return digits.replace(/(\d{4})(?=\d)/g, "$1 ");
}

function KycUpgrade({
  tier, initialName, onBack,
}: {
  tier?: number;
  initialName: string;
  onBack: () => void;
}) {
  const t = useT();
  const toast = useToast();
  const { colors } = useKinetikTheme();
  const queryClient = useQueryClient();
  const [fan, setFan] = useState("");
  const [fullName, setFullName] = useState(initialName);
  const [dob, setDob] = useState<Date | null>(null);
  const [dobOpen, setDobOpen] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [status, setStatus] = useState<ButtonStatus>("idle");

  const dobLabel = dob
    ? `${dob.getDate()} ${t("activity.monthNames").split(",")[dob.getMonth()] ?? ""} ${dob.getFullYear()}`
    : t("profile.dobSelect");

  const submit = async () => {
    if (!fan.trim() || !fullName.trim() || !dob) {
      setError(t("profile.incomplete"));
      return;
    }
    setError(undefined);
    setStatus("loading");
    const pad = (n: number) => String(n).padStart(2, "0");
    try {
      await apiFetch("/identity/kyc/upgrade", {
        method: "POST",
        body: JSON.stringify({
          fan: fan.trim(),
          full_name: fullName.trim(),
          dob: `${dob.getFullYear()}-${pad(dob.getMonth() + 1)}-${pad(dob.getDate())}`,
        }),
      });
      queryClient.invalidateQueries({ queryKey: ["profile"] });
      setStatus("success");
      toast.show({ title: t("profile.kycSubmitted"), description: t("profile.kycSubmittedSub"), tone: "success" });
      setTimeout(onBack, 900);
    } catch (e) {
      setStatus("error");
      toast.show({
        title: t("profile.kycFailed"),
        description: e instanceof Error ? e.message : undefined,
        tone: "danger",
      });
      setTimeout(() => setStatus("idle"), 1600);
    }
  };

  return (
    <Screen>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <Header title={t("profile.kyc")} subtitle={t("profile.kycSub")} onBack={onBack} />

        {/* ID-card preview: what will be sent, tier status on the card. */}
        <View style={[styles.idCard, { backgroundColor: colors.azure }]}>
          <View style={styles.idCardTop}>
            <View style={styles.idCardBrand}>
              <HugeiconsIcon icon={ShieldUserIcon} size={22} color="#FFFFFF" strokeWidth={1.8} />
              <Text style={styles.idCardBrandText}>{t("profile.kycSub")}</Text>
            </View>
            <View style={styles.idTier}>
              <Text style={styles.idTierText}>
                {tier != null
                  ? `${t("profile.currentTier")} · ${t("profile.kycTier", { tier })}`
                  : t("profile.kycUnknown")}
              </Text>
            </View>
          </View>
          <Text style={styles.idFanLabel}>{t("profile.fan").toUpperCase()}</Text>
          <Text
            style={styles.idFan}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.65}
          >
            {fan ? groupFan(fan) : "•••• •••• ••••"}
          </Text>
          <View style={styles.idCardBottom}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.idFieldLabel}>{t("profile.fullName").toUpperCase()}</Text>
              <Text style={styles.idFieldValue} numberOfLines={1}>
                {fullName.trim() || "—"}
              </Text>
            </View>
            <View>
              <Text style={styles.idFieldLabel}>{t("profile.dob").toUpperCase()}</Text>
              <Text style={styles.idFieldValue} numberOfLines={1}>
                {dob ? dobLabel : "—"}
              </Text>
            </View>
          </View>
        </View>

        <Text style={[styles.bodyText, { color: colors.textMuted, marginTop: 16 }]}>
          {t("profile.kycUpgradeSub")}
        </Text>

        <View style={{ gap: 18, marginTop: 18 }}>
          <View>
            <View style={styles.fanLabelRow}>
              <Text style={[styles.fieldLabel, { color: colors.textMuted, marginBottom: 0 }]}>{t("profile.fan")}</Text>
              <TipBubble content={t("profile.fanHint")} accessibilityLabel={t("profile.fanAbout")} align="start">
                <HugeiconsIcon icon={InformationCircleIcon} size={17} color={colors.textMuted} strokeWidth={1.8} />
              </TipBubble>
            </View>
            <View style={[styles.fanWrap, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <HugeiconsIcon icon={ShieldUserIcon} size={20} color={colors.azure} strokeWidth={1.8} />
              <TextInput
                value={groupFan(fan)}
                onChangeText={(v) => { setError(undefined); setFan(v.replace(/\D/g, "").slice(0, 16)); }}
                placeholder="•••• •••• ••••"
                placeholderTextColor={colors.textSubtle}
                keyboardType="number-pad"
                accessibilityLabel={t("profile.fan")}
                style={[styles.fanInput, { color: colors.text }]}
              />
            </View>
          </View>

          <TextField
            label={t("profile.fullName")}
            value={fullName}
            onChangeText={(v) => { setError(undefined); setFullName(v); }}
            placeholder={t("profile.fullName")}
            hint={t("profile.nameAsOnId")}
            autoCapitalize="words"
          />

          <View>
            <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>{t("profile.dob")}</Text>
            <Pressable
              onPress={() => setDobOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={`${t("profile.dob")}: ${dobLabel}`}
              style={({ pressed }) => [
                styles.dobField,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <HugeiconsIcon icon={Calendar01Icon} size={20} color={colors.azure} strokeWidth={1.8} />
              <Text
                style={[styles.dobValue, { color: dob ? colors.text : colors.textSubtle }]}
                numberOfLines={1}
              >
                {dobLabel}
              </Text>
              <HugeiconsIcon icon={ArrowRight01Icon} size={16} color={colors.textSubtle} strokeWidth={2} />
            </Pressable>
          </View>

          {error ? (
            <Text style={[styles.error, { color: colors.danger }]} accessibilityLiveRegion="polite">
              {error}
            </Text>
          ) : null}

          <PrimaryActionButton
            label={status === "success" ? t("money.done") : t("profile.submit")}
            onPress={submit}
            disabled={status === "success"}
            loading={status === "loading"}
          />
        </View>
      </KeyboardAvoidingView>

      <DobPickerSheet
        visible={dobOpen}
        value={dob}
        onClose={() => setDobOpen(false)}
        onPick={(d) => { setError(undefined); setDob(d); }}
      />
    </Screen>
  );
}

/**
 * Date-of-birth picker: year chips jump decades, MonthCalendar picks
 * the day. No date is preselected — the user must choose their own.
 */
function DobPickerSheet({
  visible, value, onClose, onPick,
}: {
  visible: boolean;
  value: Date | null;
  onClose: () => void;
  onPick: (d: Date) => void;
}) {
  const t = useT();
  const { colors } = useKinetikTheme();
  const insets = useSafeAreaInsets();
  const now = new Date();
  const [viewYear, setViewYear] = useState(value?.getFullYear() ?? now.getFullYear() - 25);
  const [viewMonth, setViewMonth] = useState(value?.getMonth() ?? 0);
  // Remount the calendar only on a year-chip jump, not on month turns.
  const [jumpKey, setJumpKey] = useState(0);

  useEffect(() => {
    if (visible) {
      setViewYear(value?.getFullYear() ?? now.getFullYear() - 25);
      setViewMonth(value?.getMonth() ?? 0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const years = useMemo(
    () => Array.from({ length: now.getFullYear() - 1919 }, (_, i) => now.getFullYear() - i),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        style={[styles.sheetBackdrop, { backgroundColor: colors.scrim }]}
        onPress={onClose}
        accessibilityLabel={t("common.cancel")}
      />
      <View
        style={[
          styles.sheet,
          {
            backgroundColor: colors.background,
            borderColor: colors.border,
            paddingBottom: insets.bottom + 18,
          },
        ]}
        accessibilityViewIsModal
      >
        <Text style={[styles.sheetTitle, { color: colors.text }]}>{t("profile.dobPick")}</Text>

        <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>{t("profile.dobYear")}</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.yearScroll}
          contentContainerStyle={styles.yearRow}
        >
          {years.map((y) => {
            const active = y === viewYear;
            return (
              <Pressable
                key={y}
                onPress={() => { setViewYear(y); setJumpKey((k) => k + 1); }}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                accessibilityLabel={String(y)}
                style={[
                  styles.yearChip,
                  {
                    backgroundColor: active ? colors.azureSoft : colors.surface,
                    borderColor: active ? colors.azure : colors.border,
                  },
                ]}
              >
                <Text style={[styles.yearText, { color: active ? colors.text : colors.textMuted }]}>
                  {y}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <MonthCalendar
          key={jumpKey}
          value={value}
          initialMonth={new Date(viewYear, viewMonth, 1)}
          minDate={new Date(1920, 0, 1)}
          maxDate={now}
          onChange={(d) => { onPick(d); setViewYear(d.getFullYear()); setViewMonth(d.getMonth()); }}
          onMonthChange={(m) => { setViewYear(m.getFullYear()); setViewMonth(m.getMonth()); }}
          monthNames={t("activity.monthNames").split(",")}
          dayNames={t("activity.dayNames").split(",")}
        />

        <PrimaryActionButton
          label={t("common.done")}
          onPress={onClose}
          disabled={!value}
          style={{ marginTop: 16 }}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: "center", gap: 8, paddingTop: 10, paddingBottom: 6 },
  avatarWrap: { width: 112, height: 112, alignItems: "center", justifyContent: "center" },
  ring: {
    position: "absolute", width: 112, height: 112, borderRadius: 56, borderWidth: 3,
  },
  avatar: {
    width: 96, height: 96, borderRadius: 48, borderWidth: 1,
    alignItems: "center", justifyContent: "center",
  },
  initials: { fontSize: 34, fontWeight: "800", letterSpacing: 0.5 },
  name: { fontSize: 24, fontWeight: "800", letterSpacing: -0.4, textAlign: "center" },
  phone: { fontSize: 15, fontWeight: "600" },
  tiles: { flexDirection: "row", gap: 10, marginTop: 18 },
  tile: {
    flex: 1, borderWidth: 1, borderRadius: 18, paddingVertical: 14, paddingHorizontal: 10,
    alignItems: "center", gap: 3,
  },
  tileValue: { fontSize: 17, fontWeight: "800" },
  tileLabel: { fontSize: 11.5, fontWeight: "600" },
  groupTitle: { fontSize: 17, fontWeight: "800", letterSpacing: -0.3, marginTop: 26, marginBottom: 10 },
  group: { borderWidth: 1, borderRadius: 20, overflow: "hidden" },
  groupRow: {
    flexDirection: "row", alignItems: "center", gap: 12,
    paddingHorizontal: 16, paddingVertical: 14, minHeight: 64,
  },
  groupPad: { padding: 16, gap: 8 },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: 68 },
  rowIcon: {
    width: 40, height: 40, borderRadius: 13, alignItems: "center", justifyContent: "center",
  },
  rowTitle: { fontSize: 15.5, fontWeight: "700" },
  rowSub: { fontSize: 13, marginTop: 1 },
  hint: { fontSize: 12.5 },
  bodyText: { fontSize: 14, lineHeight: 20 },
  error: { fontSize: 13, fontWeight: "600", textAlign: "center" },
  stepBar: { flexDirection: "row", gap: 6, marginBottom: 26 },
  stepSeg: { flex: 1, height: 4, borderRadius: 2 },
  pinHead: { alignItems: "center", gap: 6, marginBottom: 22 },
  pinTitle: { fontSize: 26, fontWeight: "800", letterSpacing: -0.5, textAlign: "center" },
  pinSub: { fontSize: 14, textAlign: "center" },
  pinError: {
    fontSize: 13, fontWeight: "600", textAlign: "center",
    minHeight: 18, marginTop: 12, marginBottom: 18,
  },
  idCard: { borderRadius: 24, padding: 20, gap: 6 },
  idCardTop: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10,
  },
  idCardBrand: { flexDirection: "row", alignItems: "center", gap: 8, flex: 1, minWidth: 0 },
  idCardBrandText: { color: "#FFFFFF", fontSize: 13.5, fontWeight: "800", flexShrink: 1 },
  idTier: {
    backgroundColor: "rgba(255,255,255,0.18)", borderRadius: 999,
    paddingHorizontal: 10, paddingVertical: 4,
  },
  idTierText: { color: "#FFFFFF", fontSize: 11, fontWeight: "800" },
  idFanLabel: {
    color: "rgba(255,255,255,0.72)", fontSize: 10.5, fontWeight: "800",
    letterSpacing: 1, marginTop: 16,
  },
  idFan: {
    color: "#FFFFFF", fontSize: 25, fontWeight: "800",
    letterSpacing: 1.5, fontVariant: ["tabular-nums"],
  },
  idCardBottom: { flexDirection: "row", gap: 18, marginTop: 16 },
  idFieldLabel: {
    color: "rgba(255,255,255,0.72)", fontSize: 10.5, fontWeight: "800", letterSpacing: 1,
  },
  idFieldValue: { color: "#FFFFFF", fontSize: 15, fontWeight: "700", marginTop: 3 },
  fieldLabel: { fontSize: 13, fontWeight: "700", marginBottom: 8 },
  fanLabelRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 8 },
  fanWrap: {
    flexDirection: "row", alignItems: "center", gap: 10,
    borderWidth: 1, borderRadius: 16, paddingHorizontal: 14, minHeight: 56,
  },
  fanInput: {
    flex: 1, fontSize: 18, fontWeight: "700", letterSpacing: 1.2,
    paddingVertical: 14, fontVariant: ["tabular-nums"],
  },
  dobField: {
    flexDirection: "row", alignItems: "center", gap: 10,
    borderWidth: 1, borderRadius: 16, paddingHorizontal: 14, minHeight: 56,
  },
  dobValue: { flex: 1, fontSize: 16, fontWeight: "600" },
  sheetBackdrop: { flex: 1 },
  sheet: {
    borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: 1,
    paddingHorizontal: 20, paddingTop: 22,
  },
  sheetTitle: { fontSize: 20, fontWeight: "800", letterSpacing: -0.4, marginBottom: 16 },
  yearScroll: { marginHorizontal: -20, marginBottom: 14 },
  yearRow: { flexDirection: "row", gap: 8, paddingHorizontal: 20, paddingVertical: 2 },
  yearChip: {
    height: 38, borderRadius: 999, borderWidth: 1, paddingHorizontal: 15,
    alignItems: "center", justifyContent: "center",
  },
  yearText: { fontSize: 14, fontWeight: "700", fontVariant: ["tabular-nums"] },
});
