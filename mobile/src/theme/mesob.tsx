/**
 * Mesob theme on Kinetik tokens.
 * User app: blue accent, gold secondary. Agent app: gold-led, blue secondary.
 * Light + dark, persisted choice, system by default.
 */
import { create } from "zustand";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Appearance, useColorScheme } from "react-native";
import type { ReactNode } from "react";
import { KinetikProvider } from "../lib/kinetik/tokens/theme";
import type { Palette } from "../lib/kinetik/tokens/tokens";
import {
  nextScheme, parseStoredMode, resolveScheme, shouldApplyHydrated,
  type Scheme, type ThemeMode,
} from "./themeLogic";

export type { ThemeMode } from "./themeLogic";
export type MesobVariant = "user" | "agent";

const STORAGE_KEY = "mesob.themeMode";

interface ThemeStore {
  mode: ThemeMode;
  hydrated: boolean;
  /** True once the user picks a theme this session; hydration then yields. */
  userSet: boolean;
  hydrate: () => Promise<void>;
  setMode: (mode: ThemeMode) => void;
}

/** Keep native chrome (status bar, sheets) on the same scheme as the UI. */
function syncNativeAppearance(mode: ThemeMode) {
  try {
    Appearance.setColorScheme(mode === "system" ? null : mode);
  } catch { /* older runtimes: JS theme still applies */ }
}

export const useThemeStore = create<ThemeStore>((set, get) => ({
  mode: "system",
  hydrated: false,
  userSet: false,
  hydrate: async () => {
    if (get().hydrated) return;
    let stored: ThemeMode | null = null;
    try {
      stored = parseStoredMode(await AsyncStorage.getItem(STORAGE_KEY));
    } catch { /* keep system */ }
    // A tap made before storage answered wins; never revert it here.
    if (shouldApplyHydrated(get().userSet, stored) && stored) {
      set({ mode: stored });
      syncNativeAppearance(stored);
    }
    set({ hydrated: true });
  },
  setMode: (mode) => {
    set({ mode, userSet: true });
    syncNativeAppearance(mode);
    AsyncStorage.setItem(STORAGE_KEY, mode).catch(() => {});
  },
}));

const BLUE = "#1267E8";
const BLUE_DARK = "#4D8DFF";
const GOLD = "#E0A721";
const GOLD_DARK = "#F2BE4A";

function palette(variant: MesobVariant, scheme: "light" | "dark"): Partial<Palette> {
  const dark = scheme === "dark";
  // Dark ground = Kinetik website/token greys (tokens.ts grey scale),
  // never blue. Blue/gold stay accents only.
  const ground: Partial<Palette> = dark
    ? {
        background: "#0A0A0A", surface: "#141414", surfaceRaised: "#1C1C1C",
        surfaceSunken: "#050505", border: "rgba(255,255,255,0.12)",
        borderStrong: "rgba(255,255,255,0.28)", text: "#EDEDED",
        textMuted: "#A1A1A1", textSubtle: "#828282",
        track: "rgba(255,255,255,0.20)", skeleton: "#1C1C1C",
        skeletonHighlight: "#2C2C2C", scrim: "rgba(0,0,0,0.62)",
      }
    : {
        background: "#F5F8FD", surface: "#FFFFFF", surfaceRaised: "#FFFFFF",
        surfaceSunken: "#EAF1FB", border: "rgba(10,45,110,0.16)",
        borderStrong: "rgba(10,45,110,0.38)", text: "#0B1738",
        textMuted: "#4E5F82", textSubtle: "#5F6F8C",
        track: "rgba(10,45,110,0.20)", skeleton: "#D7E3F4",
        skeletonHighlight: "#EFF5FD", scrim: "rgba(6,18,48,0.40)",
      };
  const blue = dark ? BLUE_DARK : BLUE;
  const gold = dark ? GOLD_DARK : GOLD;
  if (variant === "agent") {
    return {
      ...ground,
      ember: gold, emberSoft: dark ? "rgba(242,190,74,0.16)" : "rgba(224,167,33,0.16)",
      onEmber: "#2A1D00",
      ice: blue, iceSoft: dark ? "rgba(77,141,255,0.16)" : "rgba(18,103,232,0.10)",
      onIce: "#FFFFFF",
      azure: blue, azureSoft: dark ? "rgba(77,141,255,0.16)" : "rgba(18,103,232,0.10)",
      onAzure: "#FFFFFF", sky: dark ? "#8FBBFF" : "#4D8DFF",
      warning: dark ? gold : "#8A5A00",
      success: dark ? "#5BE49B" : "#0E7A45",
    };
  }
  return {
    ...ground,
    ember: blue, emberSoft: dark ? "rgba(77,141,255,0.16)" : "rgba(18,103,232,0.10)",
    onEmber: "#FFFFFF",
    ice: dark ? gold : "#B57F0E", iceSoft: dark ? "rgba(242,190,74,0.16)" : "rgba(224,167,33,0.16)",
    onIce: "#2A1D00",
    azure: blue, azureSoft: dark ? "rgba(77,141,255,0.16)" : "rgba(18,103,232,0.10)",
    onAzure: "#FFFFFF", sky: dark ? "#8FBBFF" : "#4D8DFF",
    warning: dark ? GOLD_DARK : "#8A5A00",
    success: dark ? "#5BE49B" : "#0E7A45",
  };
}

export function MesobThemeProvider({ variant, children }: { variant: MesobVariant; children: ReactNode }) {
  const mode = useThemeStore((s) => s.mode);
  const system = useColorScheme();
  const scheme = resolveScheme(mode, system);
  return (
    <KinetikProvider scheme={scheme} colors={palette(variant, scheme)}>
      {children}
    </KinetikProvider>
  );
}

/** Resolved scheme + toggle for Theme Switch wiring. */
export function useMesobScheme() {
  const mode = useThemeStore((s) => s.mode);
  const setMode = useThemeStore((s) => s.setMode);
  const system = useColorScheme();
  const scheme: Scheme = resolveScheme(mode, system);
  return {
    mode,
    scheme,
    setMode,
    setScheme: (s: Scheme) => setMode(s),
    toggleScheme: () => setMode(nextScheme(scheme)),
  };
}
