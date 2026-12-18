/**
 * Mesob typeface — Geist, the font the Kinetik site/previews render in
 * (kinetik-ui.dev CSS: `--font: "Geist Variable", …`; the credit-score
 * component itself sets no fontFamily, it inherits the host app's).
 * Geist Mono is the site's mono face; Mesob keeps the platform mono for
 * codes (copy-chip / question-deck) and uses Geist for all UI text.
 *
 * Ethiopic (am/ti): Geist has no Ethiopic glyphs. Noto Sans Ethiopic is
 * bundled as the fallback face and becomes the default family while the
 * language is Amharic or Tigrinya, so Ethiopic text never depends on
 * OS glyph fallback (which varies by device). Latin/digits inside am/ti
 * render in Noto Sans Ethiopic's Latin subset in that mode.
 *
 * Weights: each weight is its own family (expo-font). Existing styles set
 * fontWeight only, so the platform synthesises bold from the regular
 * face — same behaviour as the previous Glacial Indifference setup.
 * New/shared components should use `fontFamilyForWeight` (or the FONT
 * constants) to get the real weight files.
 */
import { Text, TextInput } from "react-native";
import { Geist_400Regular } from "@expo-google-fonts/geist/400Regular";
import { Geist_500Medium } from "@expo-google-fonts/geist/500Medium";
import { Geist_600SemiBold } from "@expo-google-fonts/geist/600SemiBold";
import { Geist_700Bold } from "@expo-google-fonts/geist/700Bold";
import { Geist_800ExtraBold } from "@expo-google-fonts/geist/800ExtraBold";
import { NotoSansEthiopic_400Regular } from "@expo-google-fonts/noto-sans-ethiopic/400Regular";
import { NotoSansEthiopic_600SemiBold } from "@expo-google-fonts/noto-sans-ethiopic/600SemiBold";
import { NotoSansEthiopic_700Bold } from "@expo-google-fonts/noto-sans-ethiopic/700Bold";
import { NotoSansEthiopic_800ExtraBold } from "@expo-google-fonts/noto-sans-ethiopic/800ExtraBold";
import type { Lang } from "../i18n";

export const FONT = {
  regular: "Geist_400Regular",
  medium: "Geist_500Medium",
  semibold: "Geist_600SemiBold",
  bold: "Geist_700Bold",
  extrabold: "Geist_800ExtraBold",
  ethiopicRegular: "NotoSansEthiopic_400Regular",
  ethiopicSemibold: "NotoSansEthiopic_600SemiBold",
  ethiopicBold: "NotoSansEthiopic_700Bold",
  ethiopicExtrabold: "NotoSansEthiopic_800ExtraBold",
} as const;

/** Pass to expo-font `useFonts` in each app's root layout. */
export const mesobFontMap = {
  [FONT.regular]: Geist_400Regular,
  [FONT.medium]: Geist_500Medium,
  [FONT.semibold]: Geist_600SemiBold,
  [FONT.bold]: Geist_700Bold,
  [FONT.extrabold]: Geist_800ExtraBold,
  [FONT.ethiopicRegular]: NotoSansEthiopic_400Regular,
  [FONT.ethiopicSemibold]: NotoSansEthiopic_600SemiBold,
  [FONT.ethiopicBold]: NotoSansEthiopic_700Bold,
  [FONT.ethiopicExtrabold]: NotoSansEthiopic_800ExtraBold,
};

/** True for languages written in Ethiopic script (Amharic, Tigrinya). */
export const isEthiopicLang = (lang: Lang) => lang === "am" || lang === "ti";

/** Default UI family for a language: Geist, Ethiopic fallback for am/ti. */
export function defaultFontFamily(lang: Lang): string {
  return isEthiopicLang(lang) ? FONT.ethiopicRegular : FONT.regular;
}

/** Real weight file for a numeric/string fontWeight, per language. */
export function fontFamilyForWeight(
  weight: string | number | undefined,
  lang: Lang = "en",
): string {
  const w = typeof weight === "string" ? parseInt(weight, 10) : weight ?? 400;
  if (isEthiopicLang(lang)) {
    if (w >= 800) return FONT.ethiopicExtrabold;
    if (w >= 700) return FONT.ethiopicBold;
    if (w >= 600) return FONT.ethiopicSemibold;
    return FONT.ethiopicRegular;
  }
  if (w >= 800) return FONT.extrabold;
  if (w >= 700) return FONT.bold;
  if (w >= 600) return FONT.semibold;
  if (w >= 500) return FONT.medium;
  return FONT.regular;
}

type WithDefaultProps = { defaultProps?: { style?: unknown } };

/**
 * Point every Text/TextInput at the language's default family. Call once
 * at startup and again whenever the language changes; screens that read
 * translations re-render on language change and pick the new default up.
 * Explicit fontFamily in a style still wins over this default.
 */
export function applyDefaultFont(lang: Lang) {
  const style = { fontFamily: defaultFontFamily(lang) };
  const text = Text as unknown as WithDefaultProps;
  text.defaultProps = { ...(text.defaultProps ?? {}), style };
  const input = TextInput as unknown as WithDefaultProps;
  input.defaultProps = { ...(input.defaultProps ?? {}), style };
}
