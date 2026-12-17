import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { HugeiconsIcon } from "@hugeicons/react-native";
import type { IconSvgElement } from "@hugeicons/react-native";
import {
  ArrowLeft01Icon,
  ArrowRight01Icon,
  CallIcon,
  CheckmarkCircle02Icon,
  GlobeIcon,
  HelpCircleIcon,
  InformationCircleIcon,
  LockIcon,
  Logout01Icon,
  Mail01Icon,
  Notification01Icon,
  ShieldUserIcon,
  UserIcon,
  Wallet02Icon,
  EyeIcon,
  EyeSlashIcon,
} from "@hugeicons/core-free-icons";

import { apiFetch, clearAccessToken } from "../../api/client";
import { useAuthStore } from "../../lib/authStore";
import { LanguagePicker, ThemeRow } from "../../components/mesob";

/* ========================================================================== */
/* Types                                                                      */
/* ========================================================================== */

interface ProfileResponse {
  data: {
    user_id: string;
    msisdn: string;
    kyc_tier: number;
    preferred_lang: string;
    fan_masked?: string;
    status: string;
    full_name?: string;
  };
}

type SubView = "main" | "pin" | "language" | "kyc" | "limits" | "support";

const KYC_TIER_LABEL = ["Tier 1 • Basic", "Tier 2 • Standard", "Tier 3 • Full KYC"];
const KYC_TIER_SHORT = ["Basic (Tier 1)", "Standard (Tier 2)", "Full KYC (Tier 3)"];
const KYC_TIER_COLOR = ["#D97706", "#2453C5", "#059669"];
const KYC_TIER_BG = ["#FFF7ED", "#EEF4FF", "#ECFDF5"];

const LANG_OPTIONS: { key: string; label: string; native: string }[] = [
  { key: "am", label: "Amharic", native: "አማርኛ" },
  { key: "om", label: "Afaan Oromoo", native: "Afaan Oromoo" },
  { key: "ti", label: "Tigrinya", native: "ትግርኛ" },
  { key: "en", label: "English", native: "English" },
];

const LANG_LABEL: Record<string, string> = {
  am: "Amharic (አማርኛ)",
  om: "Afaan Oromoo",
  ti: "Tigrinya (ትግርኛ)",
  en: "English",
};

/* ========================================================================== */
/* Component: SubHeader                                                       */
/* ========================================================================== */

function SubHeader({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <View style={styles.subHeader}>
      <Pressable
        style={({ pressed }) => [styles.subBackBtn, pressed && styles.actionPressed]}
        onPress={onBack}
        hitSlop={8}
      >
        <HugeiconsIcon icon={ArrowLeft01Icon} size={22} color="#111827" />
      </Pressable>
      <Text style={styles.subTitle}>{title}</Text>
      <View style={styles.subBackPlaceholder} />
    </View>
  );
}

/* ========================================================================== */
/* Component: MenuItem                                                        */
/* ========================================================================== */

function MenuItem({
  icon,
  label,
  subtitle,
  value,
  last,
  danger,
  onPress,
}: {
  icon: IconSvgElement;
  label: string;
  subtitle?: string;
  value?: string;
  last?: boolean;
  danger?: boolean;
  onPress?: () => void;
}) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.menuItem,
        !last && styles.menuItemBorder,
        pressed && styles.actionPressed,
      ]}
      onPress={onPress}
    >
      <View style={styles.menuItemLeft}>
        <View style={[styles.menuIconWrap, danger && styles.menuIconWrapDanger]}>
          <HugeiconsIcon
            icon={icon}
            size={19}
            color={danger ? "#DC2626" : "#2453C5"}
          />
        </View>

        <View style={styles.menuLabelWrap}>
          <Text style={[styles.menuItemLabel, danger && styles.menuItemDanger]}>
            {label}
          </Text>
          {subtitle ? <Text style={styles.menuItemSubtitle}>{subtitle}</Text> : null}
        </View>
      </View>

      <View style={styles.menuItemRight}>
        {value ? (
          <Text style={styles.menuItemValue}>{value}</Text>
        ) : (
          <HugeiconsIcon icon={ArrowRight01Icon} size={16} color="#CBD5E1" />
        )}
      </View>
    </Pressable>
  );
}

/* ========================================================================== */
/* Main Screen Component                                                      */
/* ========================================================================== */

export function ProfileScreen() {
  const { user, logout } = useAuthStore();
  const queryClient = useQueryClient();
  const [subView, setSubView] = useState<SubView>("main");

  // Notifications toggle states
  const [pushNotifs, setPushNotifs] = useState(true);
  const [smsNotifs, setSmsNotifs] = useState(true);

  // PIN change state
  const [oldPin, setOldPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [showOldPin, setShowOldPin] = useState(false);
  const [showNewPin, setShowNewPin] = useState(false);
  const [showConfirmPin, setShowConfirmPin] = useState(false);
  const [pinLoading, setPinLoading] = useState(false);

  // Language state
  const [langLoading, setLangLoading] = useState(false);

  // KYC state
  const [fan, setFan] = useState("");
  const [fullName, setFullName] = useState("");
  const [dob, setDob] = useState("");
  const [kycLoading, setKycLoading] = useState(false);

  // Fetch Profile data
  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ["profile"],
    queryFn: () => apiFetch<ProfileResponse>("/identity/me"),
  });

  const profile = data?.data;
  const tier = profile?.kyc_tier ?? user?.kycTier ?? 0;
  const msisdn = profile?.msisdn ?? user?.msisdn ?? "—";
  const currentLang = profile?.preferred_lang ?? "am";
  const displayName = profile?.full_name || "Selam Abera";
  const initials = displayName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "SA";

  /* ------------------------------------------------------------------------ */
  /* Actions                                                                  */
  /* ------------------------------------------------------------------------ */

  const handleChangePIN = async () => {
    if (oldPin.length < 4) {
      Alert.alert("Current PIN Required", "Please enter your 4-digit current PIN.");
      return;
    }
    if (newPin.length < 4) {
      Alert.alert("New PIN Too Short", "New PIN must be at least 4 digits.");
      return;
    }
    if (newPin !== confirmPin) {
      Alert.alert("PIN Mismatch", "New PIN and confirmation PIN do not match.");
      return;
    }

    setPinLoading(true);
    try {
      await apiFetch("/identity/pin/change", {
        method: "POST",
        body: JSON.stringify({ old_pin: oldPin, new_pin: newPin }),
      });
      Alert.alert("PIN Updated", "Your security PIN has been updated successfully. Please log in again.", [
        {
          text: "OK",
          onPress: () => {
            useAuthStore.getState().logout();
          }
        }
      ]);
      setOldPin("");
      setNewPin("");
      setConfirmPin("");
    } catch (e: unknown) {
      Alert.alert(
        "PIN Change Failed",
        e instanceof Error ? e.message : "Could not update PIN. Please verify your current PIN."
      );
    } finally {
      setPinLoading(false);
    }
  };

  const handleSetLanguage = async (langKey: string) => {
    setLangLoading(true);
    try {
      await apiFetch("/identity/me/language", {
        method: "PATCH",
        body: JSON.stringify({ lang: langKey }),
      });
      queryClient.invalidateQueries({ queryKey: ["profile"] });
      Alert.alert("Language Selected", `App language updated to ${LANG_LABEL[langKey]}.`);
      setSubView("main");
    } catch (e: unknown) {
      Alert.alert("Error", e instanceof Error ? e.message : "Failed to update language.");
    } finally {
      setLangLoading(false);
    }
  };

  const handleKycUpgrade = async () => {
    if (!fan.trim() || !fullName.trim() || !dob.trim()) {
      Alert.alert("Incomplete Details", "Please fill in all required fields.");
      return;
    }
    setKycLoading(true);
    try {
      await apiFetch("/identity/kyc/upgrade", {
        method: "POST",
        body: JSON.stringify({
          fan: fan.trim(),
          full_name: fullName.trim(),
          dob: dob.trim(),
        }),
      });
      Alert.alert(
        "Application Submitted",
        "Your Fayda National ID verification has been submitted for review."
      );
      setFan("");
      setFullName("");
      setDob("");
      setSubView("main");
    } catch (e: unknown) {
      Alert.alert("Submission Failed", e instanceof Error ? e.message : "Failed to submit KYC.");
    } finally {
      setKycLoading(false);
    }
  };

  const handleLogout = () => {
    Alert.alert("Log Out", "Are you sure you want to sign out of your account?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Log Out",
        style: "destructive",
        onPress: async () => {
          try {
            await apiFetch("/identity/logout", { method: "POST" });
          } catch {}
          clearAccessToken();
          logout();
        },
      },
    ]);
  };

  /* ======================================================================== */
  /* SubView: Change PIN                                                      */
  /* ======================================================================== */

  if (subView === "pin") {
    return (
      <SafeAreaView style={styles.safe}>
        <SubHeader title="Security PIN" onBack={() => setSubView("main")} />
        <ScrollView contentContainerStyle={styles.subContent} keyboardShouldPersistTaps="handled">
          <View style={styles.cardBox}>
            <View style={styles.subCardHeader}>
              <View style={styles.subCardIcon}>
                <HugeiconsIcon icon={LockIcon} size={22} color="#2453C5" />
              </View>
              <View style={styles.subCardHeaderText}>
                <Text style={styles.subCardTitle}>Change Transaction PIN</Text>
                <Text style={styles.subCardDesc}>
                  Enter your current PIN and set a new 4-digit security PIN for authorized transfers.
                </Text>
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>CURRENT PIN</Text>
              <View style={styles.passwordWrap}>
                <TextInput
                  style={styles.passwordInput}
                  value={oldPin}
                  onChangeText={setOldPin}
                  keyboardType="number-pad"
                  secureTextEntry={!showOldPin}
                  maxLength={6}
                  placeholder="••••"
                  placeholderTextColor="#94A3B8"
                />
                <Pressable onPress={() => setShowOldPin(!showOldPin)} style={styles.eyeBtn}>
                  <HugeiconsIcon
                    icon={showOldPin ? EyeSlashIcon : EyeIcon}
                    size={20}
                    color="#64748B"
                  />
                </Pressable>
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>NEW PIN</Text>
              <View style={styles.passwordWrap}>
                <TextInput
                  style={styles.passwordInput}
                  value={newPin}
                  onChangeText={setNewPin}
                  keyboardType="number-pad"
                  secureTextEntry={!showNewPin}
                  maxLength={6}
                  placeholder="••••"
                  placeholderTextColor="#94A3B8"
                />
                <Pressable onPress={() => setShowNewPin(!showNewPin)} style={styles.eyeBtn}>
                  <HugeiconsIcon
                    icon={showNewPin ? EyeSlashIcon : EyeIcon}
                    size={20}
                    color="#64748B"
                  />
                </Pressable>
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>CONFIRM NEW PIN</Text>
              <View style={styles.passwordWrap}>
                <TextInput
                  style={styles.passwordInput}
                  value={confirmPin}
                  onChangeText={setConfirmPin}
                  keyboardType="number-pad"
                  secureTextEntry={!showConfirmPin}
                  maxLength={6}
                  placeholder="••••"
                  placeholderTextColor="#94A3B8"
                />
                <Pressable onPress={() => setShowConfirmPin(!showConfirmPin)} style={styles.eyeBtn}>
                  <HugeiconsIcon
                    icon={showConfirmPin ? EyeSlashIcon : EyeIcon}
                    size={20}
                    color="#64748B"
                  />
                </Pressable>
              </View>
            </View>

            <Pressable
              style={({ pressed }) => [
                styles.primaryBtn,
                pinLoading && styles.btnDisabled,
                pressed && !pinLoading && styles.actionPressed,
              ]}
              onPress={handleChangePIN}
              disabled={pinLoading}
            >
              {pinLoading ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.primaryBtnText}>Update PIN</Text>
              )}
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  /* ======================================================================== */
  /* SubView: Language                                                        */
  /* ======================================================================== */

  if (subView === "language") {
    return (
      <SafeAreaView style={styles.safe}>
        <SubHeader title="App Language" onBack={() => setSubView("main")} />
        <ScrollView contentContainerStyle={styles.subContent}>
          <View style={styles.cardBox}>
            <View style={styles.subCardHeader}>
              <View style={styles.subCardIcon}>
                <HugeiconsIcon icon={GlobeIcon} size={22} color="#2453C5" />
              </View>
              <View style={styles.subCardHeaderText}>
                <Text style={styles.subCardTitle}>Select Preferred Language</Text>
                <Text style={styles.subCardDesc}>
                  Choose your preferred language for the Mesob app navigation and alerts.
                </Text>
              </View>
            </View>

            {LANG_OPTIONS.map((opt, i) => {
              const isSelected = currentLang === opt.key;
              const isLast = i === LANG_OPTIONS.length - 1;
              return (
                <Pressable
                  key={opt.key}
                  style={({ pressed }) => [
                    styles.langRow,
                    !isLast && styles.menuItemBorder,
                    isSelected && styles.langRowSelected,
                    pressed && styles.actionPressed,
                  ]}
                  onPress={() => handleSetLanguage(opt.key)}
                  disabled={langLoading}
                >
                  <View>
                    <Text style={[styles.langLabel, isSelected && styles.langLabelSelected]}>
                      {opt.label}
                    </Text>
                    <Text style={styles.langNative}>{opt.native}</Text>
                  </View>

                  {isSelected && (
                    <View style={styles.checkBadge}>
                      <HugeiconsIcon icon={CheckmarkCircle02Icon} size={20} color="#2453C5" />
                    </View>
                  )}
                </Pressable>
              );
            })}

            {langLoading && (
              <ActivityIndicator style={{ marginTop: 16 }} color="#2453C5" />
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  /* ======================================================================== */
  /* SubView: KYC Upgrade                                                     */
  /* ======================================================================== */

  if (subView === "kyc") {
    return (
      <SafeAreaView style={styles.safe}>
        <SubHeader title="KYC Verification" onBack={() => setSubView("main")} />
        <ScrollView contentContainerStyle={styles.subContent} keyboardShouldPersistTaps="handled">
          <View style={styles.cardBox}>
            <View style={styles.subCardHeader}>
              <View style={styles.subCardIcon}>
                <HugeiconsIcon icon={ShieldUserIcon} size={22} color="#2453C5" />
              </View>
              <View style={styles.subCardHeaderText}>
                <Text style={styles.subCardTitle}>Fayda National ID Verification</Text>
                <Text style={styles.subCardDesc}>
                  Submit your official Fayda details to unlock higher daily transaction limits.
                </Text>
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>FAYDA ACCOUNT NUMBER (FAN)</Text>
              <TextInput
                style={styles.fieldInput}
                value={fan}
                onChangeText={setFan}
                placeholder="FAN-1234-5678-9012"
                placeholderTextColor="#94A3B8"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>FULL NAME (AS ON ID)</Text>
              <TextInput
                style={styles.fieldInput}
                value={fullName}
                onChangeText={setFullName}
                placeholder="Selam Abera Worku"
                placeholderTextColor="#94A3B8"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>DATE OF BIRTH</Text>
              <TextInput
                style={styles.fieldInput}
                value={dob}
                onChangeText={setDob}
                placeholder="YYYY-MM-DD"
                placeholderTextColor="#94A3B8"
              />
            </View>

            <Pressable
              style={({ pressed }) => [
                styles.primaryBtn,
                kycLoading && styles.btnDisabled,
                pressed && !kycLoading && styles.actionPressed,
              ]}
              onPress={handleKycUpgrade}
              disabled={kycLoading}
            >
              {kycLoading ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.primaryBtnText}>Submit for Verification</Text>
              )}
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  /* ======================================================================== */
  /* SubView: Transaction Limits                                              */
  /* ======================================================================== */

  if (subView === "limits") {
    return (
      <SafeAreaView style={styles.safe}>
        <SubHeader title="Transaction Limits" onBack={() => setSubView("main")} />
        <ScrollView contentContainerStyle={styles.subContent}>
          <View style={styles.cardBox}>
            <Text style={styles.subCardTitle}>Your Current Tier: {KYC_TIER_LABEL[tier]}</Text>
            <Text style={[styles.subCardDesc, { marginBottom: 16 }]}>
              Transaction caps are set by National Bank regulations based on your verified KYC level.
            </Text>

            <View style={styles.limitsTable}>
              <View style={styles.limitsRowHeader}>
                <Text style={styles.limitsColHeader}>Tier Level</Text>
                <Text style={styles.limitsColHeader}>Daily Limit</Text>
                <Text style={styles.limitsColHeader}>Max Balance</Text>
              </View>

              <View style={[styles.limitsRow, tier === 0 && styles.limitsRowActive]}>
                <Text style={styles.limitsTierText}>Tier 1 (Basic)</Text>
                <Text style={styles.limitsValText}>ETB 10,000</Text>
                <Text style={styles.limitsValText}>ETB 50,000</Text>
              </View>

              <View style={[styles.limitsRow, tier === 1 && styles.limitsRowActive]}>
                <Text style={styles.limitsTierText}>Tier 2 (Standard)</Text>
                <Text style={styles.limitsValText}>ETB 100,000</Text>
                <Text style={styles.limitsValText}>ETB 500,000</Text>
              </View>

              <View style={[styles.limitsRow, tier === 2 && styles.limitsRowActive]}>
                <Text style={styles.limitsTierText}>Tier 3 (Full KYC)</Text>
                <Text style={styles.limitsValText}>ETB 500,000</Text>
                <Text style={styles.limitsValText}>Unlimited</Text>
              </View>
            </View>

            {tier < 2 && (
              <Pressable
                style={({ pressed }) => [styles.secondaryBtn, pressed && styles.actionPressed]}
                onPress={() => setSubView("kyc")}
              >
                <HugeiconsIcon icon={ShieldUserIcon} size={18} color="#2453C5" />
                <Text style={styles.secondaryBtnText}>Upgrade to Next Tier</Text>
              </Pressable>
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  /* ======================================================================== */
  /* Main Profile View                                                        */
  /* ======================================================================== */

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={isFetching} onRefresh={refetch} tintColor="#2453C5" />
        }
      >
        {/* Page Header */}
        <View style={styles.mainHeader}>
          <Text style={styles.mainHeaderTitle}>Profile & Settings</Text>
          <Text style={styles.mainHeaderSubtitle}>Manage your account details and security</Text>
        </View>

        {/* Kinetik Phase 1: theme + language */}
        <View style={{ gap: 10, marginBottom: 16 }}>
          <ThemeRow />
          <LanguagePicker />
        </View>

        {/* Hero Profile Identity Card */}
        <View style={styles.heroCard}>
          {/* Watermark logo */}
          <Image
            source={require("../../assets/images/mesob icon for light background.png")}
            style={styles.heroWatermark}
            resizeMode="contain"
          />

          <View style={styles.heroTop}>
            <View style={styles.avatarWrap}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{initials}</Text>
              </View>
              <View style={styles.avatarBadge}>
                <HugeiconsIcon icon={CheckmarkCircle02Icon} size={15} color="#059669" />
              </View>
            </View>

            <View style={styles.heroIdentityText}>
              <Text style={styles.displayName}>{displayName}</Text>
              <Text style={styles.phoneText}>{msisdn}</Text>

              <View
                style={[
                  styles.tierPill,
                  {
                    backgroundColor: KYC_TIER_BG[tier] ?? "#EEF4FF",
                    borderColor: KYC_TIER_COLOR[tier] ?? "#2453C5",
                  },
                ]}
              >
                <View
                  style={[
                    styles.tierDot,
                    { backgroundColor: KYC_TIER_COLOR[tier] ?? "#2453C5" },
                  ]}
                />
                <Text
                  style={[
                    styles.tierPillText,
                    { color: KYC_TIER_COLOR[tier] ?? "#2453C5" },
                  ]}
                >
                  {isLoading ? "Loading..." : KYC_TIER_LABEL[tier] ?? "Basic"}
                </Text>
              </View>
            </View>
          </View>

          {/* Quick Stats Grid */}
          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>STATUS</Text>
              <Text style={styles.statValue}>Verified</Text>
            </View>

            <View style={styles.statDivider} />

            <View style={styles.statBox}>
              <Text style={styles.statLabel}>LANGUAGE</Text>
              <Text style={styles.statValue}>
                {LANG_OPTIONS.find((l) => l.key === currentLang)?.label || "Amharic"}
              </Text>
            </View>

            <View style={styles.statDivider} />

            <View style={styles.statBox}>
              <Text style={styles.statLabel}>APP VERSION</Text>
              <Text style={styles.statValue}>v1.4.2</Text>
            </View>
          </View>
        </View>

        {/* ------------------------------------------------------------------ */}
        {/* Section: Account & Security                                        */}
        {/* ------------------------------------------------------------------ */}

        <Text style={styles.sectionTitle}>ACCOUNT & SECURITY</Text>

        <View style={styles.menuCard}>
          <MenuItem
            icon={UserIcon}
            label="Personal Details"
            subtitle="View your account information"
            value={msisdn}
          />
          <MenuItem
            icon={ShieldUserIcon}
            label="KYC Verification"
            subtitle="National ID status & limits"
            value={KYC_TIER_SHORT[tier]}
            onPress={() => setSubView("kyc")}
          />
          <MenuItem
            icon={LockIcon}
            label="Change Security PIN"
            subtitle="Update 4-digit transaction PIN"
            last
            onPress={() => setSubView("pin")}
          />
        </View>

        {/* ------------------------------------------------------------------ */}
        {/* Section: Preferences & Limits                                      */}
        {/* ------------------------------------------------------------------ */}

        <Text style={styles.sectionTitle}>PREFERENCES & LIMITS</Text>

        <View style={styles.menuCard}>
          <MenuItem
            icon={GlobeIcon}
            label="App Language"
            subtitle="Change language preferences"
            value={LANG_OPTIONS.find((l) => l.key === currentLang)?.label ?? "Amharic"}
            onPress={() => setSubView("language")}
          />
          <MenuItem
            icon={Wallet02Icon}
            label="Transaction Limits"
            subtitle="Daily and monthly transfer caps"
            value={KYC_TIER_SHORT[tier]}
            last
            onPress={() => setSubView("limits")}
          />
        </View>

        {/* ------------------------------------------------------------------ */}
        {/* Section: Support & Info                                            */}
        {/* ------------------------------------------------------------------ */}

        <Text style={styles.sectionTitle}>SUPPORT & INFORMATION</Text>

        <View style={styles.menuCard}>
          <MenuItem
            icon={HelpCircleIcon}
            label="Help Center & Support"
            subtitle="Contact customer support 24/7"
            onPress={() =>
              Alert.alert(
                "Mesob Support",
                "Call Customer Care: 9876\nEmail: support@mesobwallet.com\n\nOperating Hours: 24/7"
              )
            }
          />
          <MenuItem
            icon={InformationCircleIcon}
            label="About Mesob Wallet"
            subtitle="Terms of Service & Privacy Policy"
            last
            onPress={() =>
              Alert.alert(
                "About Mesob Wallet",
                "Mesob Digital Wallet v1.4.2\nLicensed & Regulated by National Bank of Ethiopia.\n\n© 2026 Mesob Wallet Inc."
              )
            }
          />
        </View>

        {/* Log Out Button */}
        <Pressable
          style={({ pressed }) => [styles.logoutButton, pressed && styles.actionPressed]}
          onPress={handleLogout}
        >
          <HugeiconsIcon icon={Logout01Icon} size={20} color="#DC2626" />
          <Text style={styles.logoutText}>Log Out of Account</Text>
        </Pressable>

        <Text style={styles.copyrightText}>Mesob Wallet • Version 1.4.2 (Build 204)</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

/* ========================================================================== */
/* Styles                                                                     */
/* ========================================================================== */

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },

  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 110,
  },

  subContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 40,
  },

  /* Main Header */
  mainHeader: {
    marginBottom: 16,
  },
  mainHeaderTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#111827",
  },
  mainHeaderSubtitle: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 3,
  },

  /* Sub Header */
  subHeader: {
    height: 56,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  subBackBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#F7F8FA",
    alignItems: "center",
    justifyContent: "center",
  },
  subBackPlaceholder: {
    width: 40,
  },
  subTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#111827",
  },

  /* Hero Identity Card */
  heroCard: {
    position: "relative",
    overflow: "hidden",
    backgroundColor: "#F4F7FF",
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: "#E7EEFC",
    marginBottom: 20,
  },
  heroWatermark: {
    position: "absolute",
    right: -35,
    bottom: -35,
    width: 160,
    height: 160,
    opacity: 0.18,
    zIndex: 0,
    pointerEvents: "none",
  },
  heroTop: {
    flexDirection: "row",
    alignItems: "center",
    zIndex: 1,
    marginBottom: 16,
  },
  avatarWrap: {
    position: "relative",
    marginRight: 14,
  },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: "#2453C5",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: "#FFFFFF",
  },
  avatarText: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "800",
  },
  avatarBadge: {
    position: "absolute",
    bottom: 0,
    right: 0,
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    padding: 1,
  },
  heroIdentityText: {
    flex: 1,
  },
  displayName: {
    fontSize: 17,
    fontWeight: "800",
    color: "#1E293B",
  },
  phoneText: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 2,
  },
  tierPill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 6,
  },
  tierDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 5,
  },
  tierPillText: {
    fontSize: 10,
    fontWeight: "750",
  },

  /* Stats Row */
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 12,
    zIndex: 1,
  },
  statBox: {
    flex: 1,
    alignItems: "center",
  },
  statLabel: {
    fontSize: 8,
    fontWeight: "800",
    color: "#94A3B8",
    letterSpacing: 0.6,
  },
  statValue: {
    fontSize: 12,
    fontWeight: "800",
    color: "#1E293B",
    marginTop: 3,
  },
  statDivider: {
    width: 1,
    height: 24,
    backgroundColor: "#E2E8F0",
  },

  /* Section */
  sectionTitle: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.8,
    color: "#94A3B8",
    marginBottom: 9,
    marginLeft: 4,
  },

  /* Menu Card */
  menuCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#E8EDF3",
    marginBottom: 20,
    overflow: "hidden",
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  menuItemBorder: {
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  menuItemLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  menuIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: "#EEF4FF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  menuIconWrapDanger: {
    backgroundColor: "#FEF2F2",
  },
  menuLabelWrap: {
    flex: 1,
  },
  menuItemLabel: {
    fontSize: 14,
    fontWeight: "750",
    color: "#1E293B",
  },
  menuItemSubtitle: {
    fontSize: 10,
    color: "#94A3B8",
    marginTop: 2,
  },
  menuItemDanger: {
    color: "#DC2626",
  },
  menuItemRight: {
    marginLeft: 8,
  },
  menuItemValue: {
    fontSize: 12,
    fontWeight: "600",
    color: "#64748B",
  },

  /* Logout Button */
  logoutButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 52,
    borderRadius: 16,
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
    marginTop: 6,
    marginBottom: 16,
  },
  logoutText: {
    fontSize: 14,
    fontWeight: "800",
    color: "#DC2626",
  },
  copyrightText: {
    textAlign: "center",
    fontSize: 10,
    color: "#94A3B8",
    marginBottom: 12,
  },

  /* SubViews Common Box */
  cardBox: {
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "#E8EDF3",
    padding: 18,
  },
  subCardHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 20,
  },
  subCardIcon: {
    width: 44,
    height: 44,
    borderRadius: 15,
    backgroundColor: "#EEF4FF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  subCardHeaderText: {
    flex: 1,
  },
  subCardTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#1E293B",
  },
  subCardDesc: {
    fontSize: 11,
    lineHeight: 16,
    color: "#64748B",
    marginTop: 3,
  },

  /* Form Elements */
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.7,
    color: "#94A3B8",
    marginBottom: 6,
  },
  fieldInput: {
    height: 50,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#DDE4EC",
    backgroundColor: "#F8FAFC",
    paddingHorizontal: 14,
    fontSize: 14,
    color: "#111827",
  },
  passwordWrap: {
    flexDirection: "row",
    alignItems: "center",
    height: 50,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#DDE4EC",
    backgroundColor: "#F8FAFC",
    paddingHorizontal: 14,
  },
  passwordInput: {
    flex: 1,
    fontSize: 14,
    color: "#111827",
  },
  eyeBtn: {
    padding: 6,
  },
  primaryBtn: {
    height: 52,
    borderRadius: 15,
    backgroundColor: "#173B8F",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 10,
  },
  btnDisabled: {
    opacity: 0.6,
  },
  primaryBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800",
  },
  secondaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 48,
    borderRadius: 14,
    backgroundColor: "#EEF4FF",
    marginTop: 16,
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: "750",
    color: "#2453C5",
  },

  /* Language SubView */
  langRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  langRowSelected: {
    backgroundColor: "#F4F7FF",
  },
  langLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1E293B",
  },
  langLabelSelected: {
    color: "#2453C5",
  },
  langNative: {
    fontSize: 11,
    color: "#64748B",
    marginTop: 2,
  },
  checkBadge: {
    marginLeft: 8,
  },

  /* Limits SubView */
  limitsTable: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    overflow: "hidden",
    marginBottom: 10,
  },
  limitsRowHeader: {
    flexDirection: "row",
    backgroundColor: "#F8FAFC",
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  limitsColHeader: {
    flex: 1,
    fontSize: 10,
    fontWeight: "800",
    color: "#64748B",
  },
  limitsRow: {
    flexDirection: "row",
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  limitsRowActive: {
    backgroundColor: "#EEF4FF",
  },
  limitsTierText: {
    flex: 1,
    fontSize: 11,
    fontWeight: "750",
    color: "#1E293B",
  },
  limitsValText: {
    flex: 1,
    fontSize: 11,
    color: "#475569",
  },

  actionPressed: {
    opacity: 0.75,
    transform: [{ scale: 0.985 }],
  },
});
