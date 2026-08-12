export const colors = {
  // Backgrounds
  bgLight: "#FEFCE8", // Base background (pale yellow/mint feel)
  surfaceTranslucent: "rgba(255, 255, 255, 0.7)", // Glassmorphism card bg
  surface: "#FFFFFF",
  
  // Brand
  primary: "#2563EB", // Primary Blue (replacing Violet)
  primaryDark: "#1E3A8A", // Deep Blue for gradients
  primaryLight: "rgba(37, 99, 235, 0.12)",
  secondary: "#E0A721", // Gold/Orange complement
  
  // Text
  textPrimary: "#171717",
  textSecondary: "#737373",
  textInverse: "#FFFFFF", // White text on dark gradients
  textMutedInverse: "rgba(255, 255, 255, 0.7)",
  
  // Semantic
  success: "#059669",
  error: "#DC2626",
  warning: "#F59E0B",
  
  // UI
  borderTranslucent: "rgba(255, 255, 255, 0.6)",
  border: "#E5E7EB",
  shadowSoft: "rgba(0, 0, 0, 0.08)",
  overlay: "rgba(0, 0, 0, 0.4)",
  
  // Backward compatibility
  navy: "#1E3A8A",
  textTertiary: "#A3A3A3",
  textMuted: "#A3A3A3",
  bg: "#FEFCE8",
  text: "#171717",
  successLight: "#D1FAE5",
  errorLight: "#FEE2E2",
  divider: "#E5E7EB",
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24, // Screen padding
  xl: 32, // Section spacing
  xxl: 40,
};

export const radius = {
  sm: 12,
  md: 20, // Inputs
  lg: 24, // Standard cards
  xl: 32, // Large cards
  pill: 9999, // Buttons & Bottom Nav
};

export const shadow = {
  floating: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.08,
    shadowRadius: 40,
    elevation: 10,
  },
  card: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.03,
    shadowRadius: 12,
    elevation: 2,
  },
  none: {
    shadowColor: "transparent",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  sm: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  md: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  lg: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 6,
  }
};

export const typography = {
  display: { fontSize: 36, fontWeight: "900" as const, color: colors.textPrimary, letterSpacing: -1 },
  title: { fontSize: 28, fontWeight: "800" as const, color: colors.textPrimary, letterSpacing: -0.5 },
  heading: { fontSize: 22, fontWeight: "800" as const, color: colors.textPrimary },
  subheading: { fontSize: 18, fontWeight: "600" as const, color: colors.textPrimary },
  bodyBold: { fontSize: 16, fontWeight: "600" as const, color: colors.textPrimary },
  body: { fontSize: 16, fontWeight: "400" as const, color: colors.textPrimary },
  captionBold: { fontSize: 14, fontWeight: "600" as const, color: colors.textSecondary },
  caption: { fontSize: 14, fontWeight: "400" as const, color: colors.textSecondary },
  micro: { fontSize: 12, fontWeight: "500" as const, color: colors.textSecondary, letterSpacing: 0.5 },
  label: { fontSize: 14, fontWeight: "600" as const, color: colors.textPrimary },
};
