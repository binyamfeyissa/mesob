import React, { useState, useRef } from "react";
import { View, Text, StyleSheet, Image, TouchableOpacity, Dimensions, ScrollView, NativeSyntheticEvent, NativeScrollEvent } from "react-native";
import { useRouter } from "expo-router";
import * as Notifications from "expo-notifications";
import * as Contacts from "expo-contacts";
import { useOnboardingStore } from "../../../src/lib/onboardingStore";
import { HugeiconsIcon } from "@hugeicons/react-native";
import {
  ArrowLeft02Icon,
  UserMultiple02Icon,
  Shield02Icon,
  MoneySend01Icon,
  CreditCardIcon,
  Notification01Icon,
  ContactBookIcon,
  CheckmarkCircle02Icon
} from "@hugeicons/core-free-icons";

const { width, height } = Dimensions.get("window");

export default function OnboardingScreen() {
  const [step, setStep] = useState(0);
  const scrollViewRef = useRef<ScrollView>(null);
  const router = useRouter();
  const completeOnboarding = useOnboardingStore((s) => s.completeOnboarding);

  const [selectedLanguage, setSelectedLanguage] = useState("EN");
  const [permissions, setPermissions] = useState({
    notifications: true,
    contacts: false,
  });

  const nextStep = () => {
    if (step < 3) {
      const next = step + 1;
      scrollViewRef.current?.scrollTo({ x: width * next, animated: true });
      setStep(next);
    } else handleComplete();
  };

  const prevStep = () => {
    if (step > 0) {
      const prev = step - 1;
      scrollViewRef.current?.scrollTo({ x: width * prev, animated: true });
      setStep(prev);
    }
  };

  const onScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const newStep = Math.round(e.nativeEvent.contentOffset.x / width);
    if (newStep !== step) {
      setStep(newStep);
    }
  };

  const togglePermission = async (field: 'notifications' | 'contacts') => {
    const isCurrentlyChecked = permissions[field];

    if (!isCurrentlyChecked) {
      if (field === 'notifications') {
        await Notifications.requestPermissionsAsync();
      } else if (field === 'contacts') {
        await Contacts.requestPermissionsAsync();
      }
    }

    setPermissions({ ...permissions, [field]: !isCurrentlyChecked });
  };

  const handleComplete = async () => {
    await completeOnboarding();
    router.replace("/login");
  };

  const skipOnboarding = async () => {
    await completeOnboarding();
    router.replace("/login");
  };

  const getButtonText = () => {
    switch (step) {
      case 0: return "Get Started";
      case 1: return "Continue";
      case 2: return "Next";
      case 3: return "Allow & Continue";
      default: return "Next";
    }
  };

  const renderDots = () => {
    return (
      <View style={styles.dotsContainer}>
        {[0, 1, 2, 3].map((i) => (
          <View key={i} style={[styles.dot, step === i && styles.activeDot]} />
        ))}
      </View>
    );
  };

  const LanguageOption = ({ id, label, nativeLabel, color }: { id: string, label: string, nativeLabel: string, color: string }) => {
    const isSelected = selectedLanguage === id;
    return (
      <TouchableOpacity
        style={[styles.langOption, isSelected && styles.langOptionSelected]}
        onPress={() => setSelectedLanguage(id)}
      >
        <View style={styles.langLeft}>
          <View style={[styles.langAvatar, { backgroundColor: color }]}>
            <Text style={styles.langAvatarText}>{nativeLabel.substring(0, 2)}</Text>
          </View>
          <View>
            <Text style={styles.langNativeText}>{nativeLabel}</Text>
            <Text style={styles.langLabelText}>{label}</Text>
          </View>
        </View>
        <View style={styles.radioContainer}>
          {isSelected ? <View style={styles.radioInner} /> : null}
        </View>
      </TouchableOpacity>
    );
  };

  const ServiceItem = ({ icon, title, desc, iconBg = "#DBEAFE" }: any) => (
    <View style={styles.serviceItem}>
      <View style={[styles.serviceIcon, { backgroundColor: iconBg }]}>{icon}</View>
      <View style={styles.serviceTextContainer}>
        <Text style={styles.serviceTitle}>{title}</Text>
        <Text style={styles.serviceDesc}>{desc}</Text>
      </View>
    </View>
  );

  const PermissionItem = ({ icon, title, desc, field }: any) => {
    const isChecked = permissions[field as keyof typeof permissions];
    return (
      <TouchableOpacity
        style={styles.permissionItem}
        onPress={() => togglePermission(field as 'notifications' | 'contacts')}
      >
        <View style={styles.permIcon}>{icon}</View>
        <View style={styles.permTextContainer}>
          <Text style={styles.permTitle}>{title}</Text>
          <Text style={styles.permDesc}>{desc}</Text>
        </View>
        <View style={styles.permCheckContainer}>
          {isChecked ? (
            <HugeiconsIcon icon={CheckmarkCircle02Icon} size={24} color="#1B4FDE" />
          ) : (
            <View style={styles.uncheckCircle} />
          )}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>

      {/* ABSOLUTE FIXED HEADER - Floats over content */}
      <View style={styles.header}>
        <View style={{ width: 40 }}>
          {step > 0 && (
            <TouchableOpacity onPress={prevStep} style={styles.backBtn}>
              <HugeiconsIcon icon={ArrowLeft02Icon} size={24} color="#000" />
            </TouchableOpacity>
          )}
        </View>
        <TouchableOpacity onPress={skipOnboarding} style={styles.skipBtn}>
          <Text style={styles.skipText}>Skip</Text>
        </TouchableOpacity>
      </View>

      {/* SWIPEABLE CONTENT */}
      <ScrollView
        ref={scrollViewRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        bounces={false}
        onMomentumScrollEnd={onScrollEnd}
        scrollEventThrottle={16}
        style={styles.swipeArea}
      >

        {/* STEP 0 - Full edge-to-edge image overlapping with text card */}
        <View style={{ width }}>
          <View style={styles.step0Container}>
            <View style={styles.heroContainer}>
              <Image source={require("../assets/images/mesob_hero.png")} style={styles.heroImage} />
              <View style={styles.logoContainer}>
                <Image source={require("../assets/images/mesob logo hor.png")} style={styles.logoImage} />
              </View>
            </View>
            <View style={styles.step0Card}>
              <Text style={styles.title}>Built on Trust.{'\n'}Growing Together.</Text>
              <Text style={styles.subtitle}>
                Mesob Wallet brings traditional savings and protection to your pocket. Save, borrow, insure and send money — anytime, anywhere.
              </Text>
            </View>
          </View>
        </View>

        {/* STEP 1 */}
        <View style={{ width }}>
          <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
            <View style={styles.contentPad}>
              <View style={styles.textBlock}>
                <Text style={styles.title}>Choose Your{'\n'}Language</Text>
                <Text style={styles.subtitle}>We will show everything in your preferred language.</Text>
              </View>
              <View style={styles.optionsList}>
                <LanguageOption id="AM" label="Amharic" nativeLabel="አማርኛ" color="#EAB308" />
                <LanguageOption id="OM" label="Oromiffa" nativeLabel="Afaan Oromoo" color="#22C55E" />
                <LanguageOption id="TI" label="Tigrinya" nativeLabel="ትግርኛ" color="#8B5CF6" />
                <LanguageOption id="EN" label="English" nativeLabel="English" color="#1B4FDE" />
              </View>
            </View>
          </ScrollView>
        </View>

        {/* STEP 2 */}
        <View style={{ width }}>
          <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
            <View style={styles.contentPad}>
              <View style={[styles.textBlock, { marginTop: 20 }]}>
                <Text style={styles.title}>Welcome to{'\n'}Mesob Wallet</Text>
                <Text style={styles.subtitle}>Everything you need in one place.{'\n'}Simple. Secure. For you.</Text>
              </View>
              <View style={styles.servicesList}>
                <ServiceItem
                  icon={<HugeiconsIcon icon={UserMultiple02Icon} size={24} color="#1B4FDE" />}
                  title="Iqub (Savings)"
                  desc="Join or manage rotating savings groups."
                />
                <ServiceItem
                  icon={<HugeiconsIcon icon={Shield02Icon} size={24} color="#B45309" />}
                  title="Iddir (Insurance)"
                  desc="Protect and support each other in times of need."
                  iconBg="#FEF3C7"
                />
                <ServiceItem
                  icon={<HugeiconsIcon icon={MoneySend01Icon} size={24} color="#15803D" />}
                  title="Send & Receive Money"
                  desc="Instant transfers to anyone, anytime."
                  iconBg="#DCFCE7"
                />
                <ServiceItem
                  icon={<HugeiconsIcon icon={CreditCardIcon} size={24} color="#6D28D9" />}
                  title="Loans & Credit"
                  desc="Get fair loans based on your trust and history."
                  iconBg="#F3E8FF"
                />
              </View>
            </View>
          </ScrollView>
        </View>

        {/* STEP 3 */}
        <View style={{ width }}>
          <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
            <View style={styles.contentPad}>
              <Image source={require("../assets/images/mesob_safe.png")} style={styles.contentImage} resizeMode="contain" />
              <View style={styles.textBlock}>
                <Text style={styles.title}>We Keep You Safe</Text>
                <Text style={styles.subtitle}>Allow a few permissions to help us secure your account and improve your experience.</Text>
              </View>
              <View style={styles.permissionsList}>
                <PermissionItem
                  icon={<HugeiconsIcon icon={Notification01Icon} size={24} color="#1B4FDE" />}
                  title="Notifications"
                  desc="Get important updates"
                  field="notifications"
                />
                <PermissionItem
                  icon={<HugeiconsIcon icon={ContactBookIcon} size={24} color="#B45309" />}
                  title="Contacts (Optional)"
                  desc="Find friends and send money easily"
                  field="contacts"
                />
              </View>
            </View>
          </ScrollView>
        </View>

      </ScrollView>

      {/* FIXED FOOTER */}
      <View style={styles.bottomFooter}>
        {step < 3 && renderDots()}
        <TouchableOpacity
          style={styles.primaryBtn}
          onPress={() => {
            if (step === 3) handleComplete();
            else nextStep();
          }}
        >
          <Text style={styles.primaryBtnText}>{getButtonText()}</Text>
        </TouchableOpacity>
      </View>

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  header: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingTop: 60, // Padding for status bar/notch
    paddingBottom: 10,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#F3F4F6", // Or slightly transparent if overlapping images: "rgba(255,255,255,0.8)"
    justifyContent: "center",
    alignItems: "center",
  },
  skipBtn: {
    backgroundColor: "rgba(255,255,255,0.8)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  skipText: {
    color: "#1B4FDE",
    fontSize: 16,
    fontWeight: "600",
  },
  swipeArea: {
    flex: 1,
  },
  step0Container: {
    flex: 1,
  },
  heroContainer: {
    flex: 1, // Image takes all remaining top space
    width: "100%",
  },
  heroImage: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },
  logoContainer: {
    position: "absolute",
    top: 120,
    alignSelf: "center",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.9)",
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
  },
  logoImage: {
    width: 140,
    height: 40,
    resizeMode: "contain",
  },
  step0Card: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    marginTop: -40, // overlap the image exactly like the old design
    paddingTop: 40,
    paddingBottom: 10,
    paddingHorizontal: 24,
    alignItems: "center",
  },
  scrollContent: {
    paddingTop: 110, // Pushed down so it doesn't collide with absolute header
    paddingBottom: 20,
  },
  contentPad: {
    paddingHorizontal: 24,
  },
  textBlock: {
    alignItems: "center",
    marginBottom: 20,
  },
  title: {
    fontSize: 26,
    fontWeight: "800",
    color: "#111827",
    textAlign: "center",
    marginBottom: 8,
    lineHeight: 34,
  },
  subtitle: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    lineHeight: 20,
  },
  contentImage: {
    width: "100%",
    height: 200,
    marginTop: 0,
    marginBottom: 20,
  },
  bottomFooter: {
    paddingHorizontal: 24,
    paddingBottom: 40,
    paddingTop: 16,
    backgroundColor: "#FFFFFF",
  },
  dotsContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#E5E7EB",
    marginHorizontal: 4,
  },
  activeDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#1B4FDE",
  },
  primaryBtn: {
    backgroundColor: "#1B4FDE",
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: "center",
    width: "100%",
  },
  primaryBtnText: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "700",
  },
  optionsList: {
    width: "100%",
  },
  langOption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#F3F4F6",
    marginBottom: 10,
  },
  langOptionSelected: {
    borderColor: "#1B4FDE",
    backgroundColor: "#F8FAFC",
  },
  langLeft: {
    flexDirection: "row",
    alignItems: "center",
  },
  langAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 14,
  },
  langAvatarText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "bold",
  },
  langNativeText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#111827",
  },
  langLabelText: {
    fontSize: 13,
    color: "#6B7280",
    marginTop: 2,
  },
  radioContainer: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: "#1B4FDE",
    justifyContent: "center",
    alignItems: "center",
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#1B4FDE",
  },
  servicesList: {
    width: "100%",
  },
  serviceItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#F3F4F6",
    marginBottom: 10,
    backgroundColor: "#FAFAFA",
  },
  serviceIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 14,
  },
  serviceTextContainer: {
    flex: 1,
  },
  serviceTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#111827",
  },
  serviceDesc: {
    fontSize: 13,
    color: "#6B7280",
    marginTop: 2,
    lineHeight: 18,
  },
  permissionsList: {
    width: "100%",
  },
  permissionItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#F3F4F6",
    marginBottom: 10,
    backgroundColor: "#FFFFFF",
  },
  permIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#F3F4F6",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 14,
  },
  permTextContainer: {
    flex: 1,
  },
  permTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#111827",
  },
  permDesc: {
    fontSize: 13,
    color: "#6B7280",
    marginTop: 2,
    lineHeight: 18,
  },
  permCheckContainer: {
    marginLeft: 14,
  },
  uncheckCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: "#D1D5DB",
  }
});
