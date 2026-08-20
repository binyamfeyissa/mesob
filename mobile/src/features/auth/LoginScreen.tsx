import { useEffect, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  SafeAreaView,
  Switch,
  Image,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  useWindowDimensions,
  StatusBar,
} from "react-native";
import { HugeiconsIcon } from "@hugeicons/react-native";
import {
  ArrowLeft01Icon,
  Delete02Icon,
} from "@hugeicons/core-free-icons";
import { apiFetch } from "../../api/client";
import { useAuthStore } from "../../lib/authStore";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getStoredRawPin, storePin } from "../../utils/pin";
import * as LocalAuthentication from "expo-local-authentication";
import { sanitizeEthiopianPhone } from "../../components/PhoneInput";

/* ================================================================
   CONFIG
   ================================================================ */

const PIN_LENGTH = 6;

const COLORS = {
  background: "#FFFFFF",
  text: "#202B3A",
  textSecondary: "#737D89",
  textMuted: "#A0A7AF",
  border: "#E1E4E8",
  borderActive: "#C9CDD2",
  primary: "#1B4FDE",
  danger: "#D92D20",
  dangerSoft: "#FEF3F2",
  white: "#FFFFFF",
  keypadText: "#273241",
};

/* ================================================================
   FACE ID ICON
   Deliberately built without another icon dependency so this
   file can remain self-contained.
   ================================================================ */

function FaceIdIcon({
  size = 28,
  color = COLORS.text,
}: {
  size?: number;
  color?: string;
}) {
  const eyeSize = Math.max(3, size * 0.1);

  return (
    <View
      style={[
        styles.faceIcon,
        {
          width: size,
          height: size,
          borderColor: color,
          borderRadius: size * 0.28,
        },
      ]}
    >
      <View
        style={[
          styles.faceEye,
          {
            width: eyeSize,
            height: eyeSize,
            borderRadius: eyeSize / 2,
            backgroundColor: color,
            left: size * 0.25,
            top: size * 0.33,
          },
        ]}
      />

      <View
        style={[
          styles.faceEye,
          {
            width: eyeSize,
            height: eyeSize,
            borderRadius: eyeSize / 2,
            backgroundColor: color,
            right: size * 0.25,
            top: size * 0.33,
          },
        ]}
      />

      <View
        style={[
          styles.faceMouth,
          {
            width: size * 0.28,
            height: size * 0.11,
            borderBottomWidth: Math.max(1.5, size * 0.065),
            borderColor: color,
            borderRadius: size,
            bottom: size * 0.23,
          },
        ]}
      />
    </View>
  );
}

/* ================================================================
   CUSTOM NUMPAD
   ================================================================ */

interface NumpadProps {
  onPressNumber: (number: string) => void;
  onPressBackspace: () => void;
  disabled?: boolean;
}

function Numpad({
  onPressNumber,
  onPressBackspace,
  disabled = false,
}: NumpadProps) {
  const { height } = useWindowDimensions();

  /*
    Keep the keypad responsive.

    On smaller phones the keys become slightly more compact.
    On larger devices they get more breathing room.
  */
  const compact = height < 700;

  const numbers = [
    "1",
    "2",
    "3",
    "4",
    "5",
    "6",
    "7",
    "8",
    "9",
  ];

  return (
    <View
      style={[
        styles.numpad,
        compact && styles.numpadCompact,
      ]}
    >
      <View style={styles.numpadGrid}>
        {numbers.map((number) => (
          <TouchableOpacity
            key={number}
            activeOpacity={0.55}
            disabled={disabled}
            onPress={() => onPressNumber(number)}
            style={styles.key}
          >
            <Text style={styles.keyText}>{number}</Text>
          </TouchableOpacity>
        ))}

        {/* Face ID */}
        <TouchableOpacity
          activeOpacity={0.6}
          disabled={disabled}
          onPress={() => {
            // This intentionally triggers biometric authentication
            // from the parent through the passed behavior.
          }}
          style={styles.key}
        >
          <FaceIdIcon size={30} color="#4B5563" />
        </TouchableOpacity>

        {/* Zero */}
        <TouchableOpacity
          activeOpacity={0.55}
          disabled={disabled}
          onPress={() => onPressNumber("0")}
          style={styles.key}
        >
          <Text style={styles.keyText}>0</Text>
        </TouchableOpacity>

        {/* Delete */}
        <TouchableOpacity
          activeOpacity={0.55}
          disabled={disabled}
          onPress={onPressBackspace}
          style={styles.key}
        >
          <HugeiconsIcon
            icon={Delete02Icon}
            size={28}
            color={COLORS.danger}
            strokeWidth={1.8}
          />
        </TouchableOpacity>
      </View>
    </View>
  );
}

/* ================================================================
   MAIN SCREEN
   ================================================================ */

interface LoginScreenProps {
  onSuccess: () => void;
  onRegister: () => void;
  expectedRole?: string;
}

export function LoginScreen({
  onSuccess,
  onRegister,
  expectedRole,
}: LoginScreenProps) {
  const { setSession } = useAuthStore();

  const { width, height } = useWindowDimensions();

  const [storedMsisdn, setStoredMsisdn] = useState("");
  const [inputMsisdn, setInputMsisdn] = useState("");
  const [pin, setPin] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [biometricsEnabled, setBiometricsEnabled] =
    useState(false);

  const [loginStep, setLoginStep] = useState<
    "phone" | "pin"
  >("phone");

  useEffect(() => {
    AsyncStorage.getItem("msisdn").then((value) => {
      if (value) {
        setStoredMsisdn(value);
        setLoginStep("pin");
      } else {
        setLoginStep("phone");
      }
    });
  }, []);

  /* ==============================================================
     LOGIN
     ============================================================== */

  const doLogin = async (m: string, p: string) => {
    setLoading(true);
    setError(null);

    try {
      const res = await apiFetch<{
        data: {
          access_token: string;
          refresh_token: string;
          role: string;
          kyc_tier: number;
          user_id: string;
          wallet_account_id?: string;
        };
      }>("/identity/login", {
        method: "POST",
        body: JSON.stringify({
          msisdn: m,
          pin: p,
          expected_role: "USER",
        }),
      });

      if (
        expectedRole &&
        res.data.role !== expectedRole
      ) {
        throw new Error(
          `Unauthorized. This app is for ${expectedRole}s only.`
        );
      }

      setSession({
        accessToken: res.data.access_token,
        refreshToken: res.data.refresh_token,
        role: res.data.role,
        userId: res.data.user_id,
        kycTier: res.data.kyc_tier,
        msisdn: m,
        walletAccountId:
          res.data.wallet_account_id ?? "",
      });

      await storePin(p);

      onSuccess();
    } catch (e: unknown) {
      setError(
        e instanceof Error
          ? e.message
          : "Unable to sign in. Please try again."
      );

      setPin("");
    } finally {
      setLoading(false);
    }
  };

  /* ==============================================================
     BIOMETRIC AUTH
     ============================================================== */

  const handleBiometricAuth = async () => {
    try {
      const hasHardware =
        await LocalAuthentication.hasHardwareAsync();

      if (!hasHardware) {
        Alert.alert(
          "Face ID unavailable",
          "Biometric authentication is not available on this device."
        );
        return;
      }

      const isEnrolled =
        await LocalAuthentication.isEnrolledAsync();

      if (!isEnrolled) {
        Alert.alert(
          "Face ID not set up",
          "Please set up Face ID or another biometric method on your device first."
        );
        return;
      }

      const auth =
        await LocalAuthentication.authenticateAsync({
          promptMessage: "Login to Mesob Wallet",
          fallbackLabel: "Use PIN",
        });

      if (auth.success) {
        const rawPin = await getStoredRawPin();

        if (rawPin && storedMsisdn) {
          await doLogin(
            storedMsisdn,
            rawPin
          );
        } else {
          Alert.alert(
            "PIN required",
            "Please log in with your PIN once before using Face ID."
          );
        }
      }
    } catch (e: any) {
      Alert.alert(
        "Authentication failed",
        e?.message || "Please try again."
      );
    }
  };

  /* ==============================================================
     PHONE
     ============================================================== */

  const handlePhoneContinue = () => {
    let formattedMsisdn = inputMsisdn;

    if (
      formattedMsisdn.startsWith("9") &&
      formattedMsisdn.length === 9
    ) {
      formattedMsisdn = `+251${formattedMsisdn}`;
    } else if (
      formattedMsisdn.startsWith("09") &&
      formattedMsisdn.length === 10
    ) {
      formattedMsisdn = `+251${formattedMsisdn.substring(1)}`;
    }

    if (
      !formattedMsisdn.match(/^\+2519\d{8}$/)
    ) {
      setError(
        "Enter a valid Ethiopian mobile number."
      );
      return;
    }

    setError(null);
    setStoredMsisdn(formattedMsisdn);
    setLoginStep("pin");
  };

  /* ==============================================================
     PIN
     ============================================================== */

  const handlePressNumber = (number: string) => {
    if (loading || pin.length >= PIN_LENGTH) {
      return;
    }

    const nextPin = pin + number;

    setPin(nextPin);

    if (nextPin.length === PIN_LENGTH) {
      if (storedMsisdn) {
        doLogin(storedMsisdn, nextPin);
      } else {
        setError("Please enter your mobile number first.");
      }
    }
  };

  const handlePressBackspace = () => {
    if (loading || pin.length === 0) {
      return;
    }

    setPin(pin.slice(0, -1));
    setError(null);
  };

  /* ==============================================================
     ACCOUNT SWITCH
     ============================================================== */

  const handleUseAnotherNumber = async () => {
    try {
      await AsyncStorage.clear();
    } catch {
      // Preserve existing behavior.
    }

    setStoredMsisdn("");
    setInputMsisdn("");
    setPin("");
    setError(null);
    setLoginStep("phone");
  };

  /* ==============================================================
     PHONE SCREEN
     ============================================================== */

  if (loginStep === "phone") {
    return (
      <SafeAreaView style={styles.safe}>
        <StatusBar
          barStyle="dark-content"
          backgroundColor={COLORS.background}
        />

        <KeyboardAvoidingView
          style={styles.flex}
          behavior={
            Platform.OS === "ios"
              ? "padding"
              : "height"
          }
        >
          <View style={styles.phoneScreen}>
            {/* Top branding */}
            <View style={styles.phoneTop}>
              <Image
                source={require("../../assets/images/mesob logo ver.png")}
                style={styles.phoneLogo}
              />

              <TouchableOpacity
                activeOpacity={0.7}
                style={styles.language}
              >
                <Text style={styles.languageText}>
                  EN
                </Text>
              </TouchableOpacity>
            </View>

            {/* Main content */}
            <View
              style={[
                styles.phoneMain,
                height < 700 &&
                styles.phoneMainCompact,
              ]}
            >
              <View style={styles.phoneHeading}>
                <Text style={styles.phoneEyebrow}>
                  MESOB WALLET
                </Text>

                <Text style={styles.phoneTitle}>
                  Welcome back
                </Text>

                <Text style={styles.phoneSubtitle}>
                  Sign in securely with your mobile
                  number.
                </Text>
              </View>

              {/* Phone field */}
              <View style={styles.phoneFieldGroup}>
                <Text style={styles.phoneLabel}>
                  Mobile number
                </Text>

                <View
                  style={[
                    styles.phoneInput,
                    error &&
                    styles.phoneInputError,
                  ]}
                >
                  {/* Static country code.
                      No dropdown because there is
                      nothing to select. */}
                  <View
                    style={styles.countryCodeContainer}
                  >
                    <Text style={styles.flag}>
                      🇪🇹
                    </Text>

                    <Text
                      style={styles.countryCodeText}
                    >
                      +251
                    </Text>
                  </View>

                  <View
                    style={styles.phoneDivider}
                  />

                  <TextInput
                    value={inputMsisdn}
                    onChangeText={(value) => {
                      setError(null);

                      setInputMsisdn(
                        sanitizeEthiopianPhone(
                          value
                        )
                      );
                    }}
                    keyboardType="phone-pad"
                    placeholder="9XX XXX XXX"
                    placeholderTextColor={
                      COLORS.textMuted
                    }
                    maxLength={10}
                    autoFocus
                    selectionColor={
                      COLORS.primary
                    }
                    style={styles.phoneInputText}
                  />
                </View>

                {error && (
                  <Text style={styles.phoneError}>
                    {error}
                  </Text>
                )}
              </View>

              {/* Continue */}
              <TouchableOpacity
                activeOpacity={0.85}
                disabled={loading}
                onPress={handlePhoneContinue}
                style={[
                  styles.continueButton,
                  loading &&
                  styles.continueButtonDisabled,
                ]}
              >
                <Text
                  style={styles.continueButtonText}
                >
                  Continue
                </Text>
              </TouchableOpacity>
            </View>

            {/* Bottom */}
            <View style={styles.phoneBottom}>
              <Text style={styles.phoneBottomText}>
                Don't have an account?
              </Text>

              <TouchableOpacity
                activeOpacity={0.7}
                onPress={onRegister}
              >
                <Text
                  style={styles.phoneRegisterLink}
                >
                  Register
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  /* ==============================================================
     PIN SCREEN
     ============================================================== */

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar
        barStyle="dark-content"
        backgroundColor={COLORS.background}
      />

      <View style={styles.pinScreen}>
        {/* ==========================================================
            PIN HEADER
            ========================================================== */}

        <View
          style={[
            styles.pinHeader,
            height < 700 &&
            styles.pinHeaderCompact,
          ]}
        >
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={handleUseAnotherNumber}
            style={styles.pinBackButton}
          >
            <HugeiconsIcon
              icon={ArrowLeft01Icon}
              size={23}
              color={COLORS.text}
              strokeWidth={1.8}
            />
          </TouchableOpacity>
        </View>

        {/* ==========================================================
            PIN CONTENT
            ========================================================== */}

        <View
          style={[
            styles.pinContent,
            height < 700 &&
            styles.pinContentCompact,
          ]}
        >
          <Text style={styles.pinEyebrow}>
            WELCOME BACK
          </Text>

          <Text style={styles.pinTitle}>
            Enter your PIN
          </Text>

          <Text style={styles.pinSubtitle}>
            Enter your {PIN_LENGTH}-digit PIN
          </Text>

          {/* PIN indicators */}
          <View style={styles.pinIndicators}>
            {Array.from({
              length: PIN_LENGTH,
            }).map((_, index) => {
              const filled =
                pin.length > index;

              return (
                <View
                  key={index}
                  style={[
                    styles.pinBox,
                    filled &&
                    styles.pinBoxFilled,
                  ]}
                >
                  {filled && (
                    <View
                      style={styles.pinDot}
                    />
                  )}
                </View>
              );
            })}
          </View>

          {/* Error */}
          {error && (
            <Text style={styles.pinError}>
              {error}
            </Text>
          )}
        </View>

        {/* ==========================================================
            FACE ID / BIOMETRIC
            ========================================================== */}



        {/* ==========================================================
            NUMPAD
            ========================================================== */}

        <View
          style={[
            styles.numpadContainer,
            height < 700 &&
            styles.numpadContainerCompact,
          ]}
        >
          <View style={styles.numpadGrid}>
            {[
              "1",
              "2",
              "3",
              "4",
              "5",
              "6",
              "7",
              "8",
              "9",
            ].map((number) => (
              <TouchableOpacity
                key={number}
                activeOpacity={0.5}
                disabled={loading}
                onPress={() =>
                  handlePressNumber(number)
                }
                style={styles.key}
              >
                <Text style={styles.keyText}>
                  {number}
                </Text>
              </TouchableOpacity>
            ))}

            {/* Face ID */}
            <TouchableOpacity
              activeOpacity={0.6}
              disabled={loading}
              onPress={handleBiometricAuth}
              style={styles.key}
            >
              <FaceIdIcon
                size={29}
                color="#4B5563"
              />
            </TouchableOpacity>

            {/* 0 */}
            <TouchableOpacity
              activeOpacity={0.5}
              disabled={loading}
              onPress={() =>
                handlePressNumber("0")
              }
              style={styles.key}
            >
              <Text style={styles.keyText}>
                0
              </Text>
            </TouchableOpacity>

            {/* Delete */}
            <TouchableOpacity
              activeOpacity={0.5}
              disabled={loading}
              onPress={handlePressBackspace}
              style={styles.key}
            >
              <HugeiconsIcon
                icon={Delete02Icon}
                size={28}
                color={COLORS.danger}
                strokeWidth={1.8}
              />
            </TouchableOpacity>
          </View>
        </View>

        {/* ==========================================================
            ACCOUNT SWITCH
            ========================================================== */}

        <View
          style={[
            styles.accountSwitch,
            height < 700 &&
            styles.accountSwitchCompact,
          ]}
        >
          <Text style={styles.accountSwitchText}>
            Not your account?
          </Text>

          <TouchableOpacity
            activeOpacity={0.7}
            onPress={handleUseAnotherNumber}
          >
            <Text
              style={styles.accountSwitchLink}
            >
              Log out
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

/* ================================================================
   STYLES
   ================================================================ */

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },

  safe: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  /* ==============================================================
     PHONE SCREEN
     ============================================================== */

  phoneScreen: {
    flex: 1,
    paddingHorizontal: 32,
    backgroundColor: COLORS.background,
  },

  phoneTop: {
    height: 72,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  phoneLogo: {
    width: 52,
    height: 52,
    resizeMode: "contain",
  },

  language: {
    paddingHorizontal: 5,
    paddingVertical: 8,
  },

  languageText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 0.4,
  },

  phoneMain: {
    flex: 1,
    justifyContent: "center",
    paddingBottom: 35,
  },

  phoneMainCompact: {
    paddingBottom: 12,
  },

  phoneHeading: {
    marginBottom: 34,
  },

  phoneEyebrow: {
    color: COLORS.primary,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.7,
    marginBottom: 10,
  },

  phoneTitle: {
    color: COLORS.text,
    fontSize: 36,
    lineHeight: 42,
    fontWeight: "800",
    letterSpacing: -1.2,
  },

  phoneSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 16,
    lineHeight: 23,
    marginTop: 9,
    maxWidth: 320,
  },

  phoneFieldGroup: {
    marginBottom: 18,
  },

  phoneLabel: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 9,
  },

  phoneInput: {
    height: 62,
    width: "100%",
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    backgroundColor: COLORS.white,
    flexDirection: "row",
    alignItems: "center",
  },

  phoneInputError: {
    borderColor: "#FDA29B",
  },

  countryCodeContainer: {
    paddingLeft: 16,
    paddingRight: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },

  flag: {
    fontSize: 18,
  },

  countryCodeText: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "700",
  },

  phoneDivider: {
    width: 1,
    height: 30,
    backgroundColor: COLORS.border,
  },

  phoneInputText: {
    flex: 1,
    height: "100%",
    paddingHorizontal: 15,
    color: COLORS.text,
    fontSize: 17,
    fontWeight: "600",
    letterSpacing: 0.2,
  },

  phoneError: {
    color: COLORS.danger,
    fontSize: 12,
    marginTop: 7,
    fontWeight: "500",
  },

  continueButton: {
    height: 58,
    borderRadius: 14,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },

  continueButtonDisabled: {
    opacity: 0.55,
  },

  continueButtonText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: "800",
  },

  phoneBottom: {
    height: 70,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },

  phoneBottomText: {
    color: COLORS.textSecondary,
    fontSize: 14,
  },

  phoneRegisterLink: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: "800",
  },

  /* ==============================================================
     PIN SCREEN
     ============================================================== */

  pinScreen: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingHorizontal: 32,
  },

  pinHeader: {
    height: 62,
    justifyContent: "center",
  },

  pinHeaderCompact: {
    height: 48,
  },

  pinBackButton: {
    width: 42,
    height: 42,
    alignItems: "flex-start",
    justifyContent: "center",
  },

  pinContent: {
    alignItems: "flex-start",
    paddingTop: 13,
  },

  pinContentCompact: {
    paddingTop: 3,
  },

  pinEyebrow: {
    color: COLORS.primary,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.6,
    marginBottom: 9,
  },

  pinTitle: {
    color: COLORS.text,
    fontSize: 34,
    lineHeight: 40,
    fontWeight: "800",
    letterSpacing: -1,
  },

  pinSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 16,
    lineHeight: 22,
    marginTop: 7,
  },

  pinIndicators: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    maxWidth: 320,
    alignSelf: "center",
    gap: 8,
    marginTop: 26,
  },

  pinBox: {
    flex: 1,
    maxWidth: 46,
    height: 52,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },

  pinBoxFilled: {
    borderColor: COLORS.borderActive,
  },

  pinDot: {
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: COLORS.text,
  },

  pinError: {
    color: COLORS.danger,
    fontSize: 12,
    marginTop: 10,
    fontWeight: "500",
  },

  /* ==============================================================
     FACE LOGIN
     ============================================================== */

  faceLogin: {
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    marginBottom: 3,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },

  faceLoginText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: "600",
  },

  /* ==============================================================
     FACE ICON
     ============================================================== */

  faceIcon: {
    position: "relative",
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },

  faceEye: {
    position: "absolute",
  },

  faceMouth: {
    position: "absolute",
  },

  /* ==============================================================
     NUMPAD
     ============================================================== */

  numpadContainer: {
    width: "100%",
    flex: 1,
    justifyContent: "center",
    minHeight: 260,
    maxHeight: 410,
  },

  numpadContainerCompact: {
    minHeight: 220,
    maxHeight: 300,
  },

  numpad: {
    width: "100%",
  },

  numpadCompact: {
    paddingBottom: 0,
  },

  numpadGrid: {
    width: "100%",
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
  },

  key: {
    width: "33.333%",
    height: 72,
    alignItems: "center",
    justifyContent: "center",
  },

  keyText: {
    color: COLORS.keypadText,
    fontSize: 29,
    lineHeight: 35,
    fontWeight: "700",
    includeFontPadding: false,
  },

  /* ==============================================================
     ACCOUNT SWITCH
     ============================================================== */

  accountSwitch: {
    height: 58,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },

  accountSwitchCompact: {
    height: 48,
  },

  accountSwitchText: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "400",
  },

  accountSwitchLink: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800",
    textDecorationLine: "underline",
    textDecorationStyle: "solid",
  },

  /* ==============================================================
     DEVELOPMENT
     ============================================================== */

  devArea: {
    position: "absolute",
    top: 8,
    right: 15,
    flexDirection: "row",
    gap: 5,
    opacity: 0.25,
  },

  devButton: {
    paddingHorizontal: 5,
    paddingVertical: 3,
  },

  devText: {
    color: COLORS.text,
    fontSize: 7,
    fontWeight: "600",
  },
});