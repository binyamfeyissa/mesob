/**
 * Profile — Kinetik redesign. Real data only:
 * GET /identity/me (thin: may omit name/tier/status), PATCH
 * /identity/me/language, POST /identity/pin/change,
 * POST /identity/kyc/upgrade, POST /identity/logout.
 * No fake name, "Verified", version, KYC limits or dead toggles.
 */
import { useEffect, useRef, useState } from "react";
import { Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  HelpCircleIcon, Invoice01Icon, LockIcon, Logout01Icon,
  Notification01Icon, ShieldUserIcon,
} from "@hugeicons/core-free-icons";
import { apiFetch, clearAccessToken } from "../../api/client";
import { useAuthStore } from "../../lib/authStore";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { MorphSheet } from "../../components/kinetik/morph-sheet";
import { NoticeBar } from "../../components/kinetik/notice-bar";
import { StatusButton, type ButtonStatus } from "../../components/kinetik/status-button";
import {
  Avatar, Header, LanguagePicker, MesobRow, PinDots, PinPad, Screen,
  SectionTitle, ServerUrlSetting, StatusPill, ThemeRow, isWeakPin, useToast,
} from "../../components/mesob";
import { EntriesSkeleton } from "../wallet/TransactionList";
import { PrimaryButton, TextField } from "../payments/PaymentFlow";
import { useLanguageStore, useT } from "../../i18n";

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

export function ProfileScreen() {
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const { colors } = useKinetikTheme();
  const { user, logout } = useAuthStore();
  const queryClient = useQueryClient();
  const lang = useLanguageStore((s) => s.lang);

  const [subView, setSubView] = useState<SubView>("main");
  const [logoutOpen, setLogoutOpen] = useState(false);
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
  if (subView === "kyc") return <KycUpgrade tier={tier} onBack={() => setSubView("main")} />;

  return (
    <MorphSheet
      open={logoutOpen}
      onOpenChange={(open) => { if (!loggingOut) setLogoutOpen(open); }}
      snapPoints={[0.42, 0.6]}
      accessibilityLabel={t("profile.logoutTitle")}
      sheet={
        <View style={styles.sheetContent}>
          <Text style={[styles.sheetTitle, { color: colors.text }]}>{t("profile.logoutTitle")}</Text>
          <Text style={[styles.sheetText, { color: colors.textMuted }]}>{t("profile.logoutText")}</Text>
          <Pressable onPress={doLogout} disabled={loggingOut} accessibilityRole="button"
            accessibilityLabel={t("profile.logout")}
            style={[styles.dangerBtn, { backgroundColor: colors.danger, opacity: loggingOut ? 0.6 : 1 }]}>
            <Text style={[styles.dangerText, { color: colors.onEmber }]}>{t("profile.logout")}</Text>
          </Pressable>
          <Pressable onPress={() => setLogoutOpen(false)} disabled={loggingOut}
            accessibilityRole="button" accessibilityLabel={t("common.cancel")}
            style={{ alignItems: "center", paddingVertical: 10 }}>
            <Text style={{ color: colors.azure, fontWeight: "700", fontSize: 15 }}>{t("common.cancel")}</Text>
          </Pressable>
        </View>
      }
    >
      <Screen refreshControl={
        <RefreshControl refreshing={profileQuery.isRefetching}
          onRefresh={() => profileQuery.refetch()} tintColor={colors.azure} />
      }>
        <Header title={t("profile.title")} subtitle={t("profile.sub")} />

        {profileQuery.isLoading ? (
          <EntriesSkeleton rows={2} />
        ) : (
          <View style={[styles.identity, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Avatar name={fullName || msisdn || "M"} size={56} />
            <View style={{ flex: 1, gap: 4 }}>
              {fullName ? (
                <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>{fullName}</Text>
              ) : null}
              <Text style={[fullName ? styles.phone : styles.name, { color: fullName ? colors.textMuted : colors.text }]}
                numberOfLines={1}>
                {msisdn || "—"}
              </Text>
              <View style={{ flexDirection: "row" }}>
                {tier != null ? (
                  <StatusPill label={`${t("profile.kyc")} · ${t("profile.kycTier", { tier })}`} tone="success" />
                ) : (
                  <StatusPill label={t("profile.kycUnknown")} tone="neutral" />
                )}
              </View>
            </View>
          </View>
        )}
        {profileQuery.isError ? (
          <View style={{ marginTop: 12 }}>
            <NoticeBar tone="neutral" messages={[{ text: t("profile.loadError") }]} />
          </View>
        ) : null}

        <SectionTitle title={t("profile.security")} />
        <View style={{ gap: 10 }}>
          <MesobRow icon={ShieldUserIcon} title={t("profile.kyc")} subtitle={t("profile.kycSub")}
            trailing={tier != null
              ? <Text style={{ color: colors.textMuted, fontWeight: "700" }}>{t("profile.kycTier", { tier })}</Text>
              : undefined}
            onPress={() => setSubView("kyc")} />
          <MesobRow icon={LockIcon} title={t("profile.changePin")} subtitle={t("profile.changePinSub")}
            onPress={() => setSubView("pin")} />
        </View>

        <SectionTitle title={t("profile.preferences")} />
        <View style={{ gap: 10 }}>
          <ThemeRow />
          <LanguagePicker />
          <ServerUrlSetting />
          <Text style={[styles.hint, { color: colors.textMuted }]}>{t("profile.languageSub")}</Text>
        </View>

        <SectionTitle title={t("profile.support")} />
        <View style={{ gap: 10 }}>
          <MesobRow icon={Notification01Icon} title={t("profile.notifications")}
            subtitle={t("profile.notificationsSub")}
            onPress={() => router.push("/notifications" as never)} />
          <MesobRow icon={Invoice01Icon} title={t("activity.statements")}
            subtitle={t("profile.statementsSub")}
            onPress={() => router.push("/statements" as never)} />
          <MesobRow icon={HelpCircleIcon} title={t("profile.help")} subtitle={t("profile.helpSub")}
            onPress={() => router.push("/help" as never)} />
          <MesobRow icon={Logout01Icon} title={t("profile.logout")}
            iconColor={colors.danger} iconBg={colors.surfaceSunken}
            onPress={() => setLogoutOpen(true)} />
        </View>
      </Screen>
    </MorphSheet>
  );
}

function ChangePin({ onBack }: { onBack: () => void }) {
  const t = useT();
  const toast = useToast();
  const { colors } = useKinetikTheme();
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [pins, setPins] = useState(["", "", ""]);
  const [error, setError] = useState<string | undefined>();
  const [status, setStatus] = useState<ButtonStatus>("idle");

  const labels = [t("profile.currentPin"), t("profile.newPin"), t("profile.confirmPin")];
  const current = pins[step] ?? "";

  const setCurrent = (pin: string) => {
    setError(undefined);
    setPins((p) => p.map((v, i) => (i === step ? pin : v)));
  };

  const next = async () => {
    if (current.length < 4) { setError(t("profile.pinTooShort")); return; }
    if (step === 1 && isWeakPin(current)) { setError(t("profile.pinWeak")); return; }
    if (step < 2) { setStep((step + 1) as 1 | 2); return; }
    if (pins[1] !== pins[2]) {
      setError(t("profile.pinMismatch"));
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
      toast.show({
        title: t("profile.pinChangeFailed"),
        description: e instanceof Error ? e.message : undefined,
        tone: "danger",
      });
    }
  };

  return (
    <Screen>
      <Header title={t("profile.changePin")} subtitle={t("profile.changePinSub")}
        onBack={step === 0 ? onBack : () => setStep((step - 1) as 0 | 1)} />
      <Text style={[styles.pinLabel, { color: colors.text }]}>{labels[step]}</Text>
      <PinDots length={6} filled={current.length} error={!!error} />
      {error ? <Text style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}
      <PinPad
        disabled={status === "loading" || status === "success"}
        deleteLabel={t("money.deleteDigit")}
        onDigit={(d) => setCurrent(current.length < 6 ? current + d : current)}
        onDelete={() => setCurrent(current.slice(0, -1))}
      />
      <View style={{ alignItems: "center", marginTop: 20 }}>
        <StatusButton status={status} onPress={next} disabled={current.length < 4}
          successLabel={t("money.done")} errorLabel={t("common.retry")}>
          {step < 2 ? t("money.continue") : t("profile.changePin")}
        </StatusButton>
      </View>
    </Screen>
  );
}

function KycUpgrade({ tier, onBack }: { tier?: number; onBack: () => void }) {
  const t = useT();
  const toast = useToast();
  const { colors } = useKinetikTheme();
  const queryClient = useQueryClient();
  const [fan, setFan] = useState("");
  const [fullName, setFullName] = useState("");
  const [dob, setDob] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [status, setStatus] = useState<ButtonStatus>("idle");

  const submit = async () => {
    if (!fan.trim() || !fullName.trim() || !dob.trim()) {
      setError(t("profile.incomplete"));
      return;
    }
    setError(undefined);
    setStatus("loading");
    try {
      await apiFetch("/identity/kyc/upgrade", {
        method: "POST",
        body: JSON.stringify({ fan: fan.trim(), full_name: fullName.trim(), dob: dob.trim() }),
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
    }
  };

  return (
    <Screen>
      <Header title={t("profile.kyc")} subtitle={t("profile.kycSub")} onBack={onBack} />
      <View style={{ gap: 18 }}>
        {tier != null ? (
          <View style={{ flexDirection: "row" }}>
            <StatusPill label={`${t("profile.kyc")} · ${t("profile.kycTier", { tier })}`} tone="success" />
          </View>
        ) : null}
        <Text style={[styles.sheetText, { color: colors.textMuted }]}>{t("profile.kycUpgradeSub")}</Text>
        <TextField label={t("profile.fan")} value={fan} onChangeText={setFan}
          placeholder={t("profile.fan")} keyboardType="number-pad" />
        <TextField label={t("profile.fullName")} value={fullName} onChangeText={setFullName}
          placeholder={t("profile.fullName")} autoCapitalize="words" />
        <TextField label={t("profile.dob")} value={dob} onChangeText={setDob}
          placeholder={t("profile.dobHint")} hint={t("profile.dobHint")} keyboardType="number-pad" />
        {error ? <Text style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}
        <View style={{ alignItems: "center" }}>
          <StatusButton status={status} onPress={submit}
            successLabel={t("money.done")} errorLabel={t("common.retry")}>
            {t("profile.submit")}
          </StatusButton>
        </View>
        <PrimaryButton label={t("money.back")} onPress={onBack} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  identity: {
    flexDirection: "row", alignItems: "center", gap: 14, borderWidth: 1,
    borderRadius: 20, padding: 16,
  },
  name: { fontSize: 19, fontWeight: "800", letterSpacing: -0.3 },
  phone: { fontSize: 14, fontWeight: "600" },
  hint: { fontSize: 12.5 },
  sheetContent: { paddingHorizontal: 20, paddingBottom: 32, gap: 12 },
  sheetTitle: { fontSize: 20, fontWeight: "800", letterSpacing: -0.3 },
  sheetText: { fontSize: 14, lineHeight: 20 },
  dangerBtn: { borderRadius: 16, paddingVertical: 16, alignItems: "center", marginTop: 8 },
  dangerText: { fontSize: 16, fontWeight: "800" },
  pinLabel: { fontSize: 17, fontWeight: "800", textAlign: "center", marginTop: 8 },
  error: { fontSize: 13, fontWeight: "600", textAlign: "center" },
});
