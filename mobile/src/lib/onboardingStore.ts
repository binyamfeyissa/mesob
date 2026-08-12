import { create } from "zustand";
import AsyncStorage from "@react-native-async-storage/async-storage";

interface OnboardingStore {
  isReady: boolean;
  hasOnboarded: boolean;
  hydrate: () => Promise<void>;
  completeOnboarding: () => Promise<void>;
}

export const useOnboardingStore = create<OnboardingStore>((set) => ({
  isReady: false,
  hasOnboarded: false,

  hydrate: async () => {
    try {
      const value = await AsyncStorage.getItem("has_onboarded");
      set({ hasOnboarded: value === "true", isReady: true });
    } catch (e) {
      set({ hasOnboarded: false, isReady: true });
    }
  },

  completeOnboarding: async () => {
    try {
      await AsyncStorage.setItem("has_onboarded", "true");
      set({ hasOnboarded: true });
    } catch (e) {
      // ignore
    }
  },
}));
