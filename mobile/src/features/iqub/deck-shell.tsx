/**
 * Deck shell for group creation — reimagination.
 * The shared Kinetik QuestionDeck only accepts string options, so it cannot
 * host a SeatPicker / MoneyField / ChoiceCards / review card. This local
 * shell keeps the deck language (loose rotated cards behind, progress
 * dashes, QUESTION eyebrow, one card at a time) while every question —
 * including seats, amount, choices and review — lives inside the deck.
 * No close (X) button: the wizard owns a single back button.
 */
import { useEffect, useRef, type ReactNode } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { WordCascade } from "../../components/kinetik/word-cascade";

interface DeckShellProps {
  step: number;
  total: number;
  /** e.g. translated "Question" */
  eyebrow: string;
  title: string;
  hint?: string;
  /**
   * Keyboard is up: shrink the card head (no hint, smaller title, tighter
   * padding) so the input, quick-amount chips and info below them stay
   * visible above the keyboard instead of hiding behind it.
   */
  compact?: boolean;
  children: ReactNode;
}

export function DeckShell({ step, total, eyebrow, title, hint, compact = false, children }: DeckShellProps) {
  const scrollRef = useRef<ScrollView>(null);
  // New question starts at the top; when the keyboard opens, keep the
  // whole question reachable by scrolling the tail (chips / info) into
  // view above the keyboard.
  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [step]);
  useEffect(() => {
    if (!compact) return;
    const id = setTimeout(
      () => scrollRef.current?.scrollToEnd({ animated: true }),
      80
    );
    return () => clearTimeout(id);
  }, [compact, step]);
  const { colors } = useKinetikTheme();
  return (
    <View style={[styles.stage, compact && styles.stageCompact]}>
      <View
        pointerEvents="none"
        style={[
          styles.backCard,
          styles.backLeft,
          { backgroundColor: colors.surfaceSunken, borderColor: colors.borderStrong },
        ]}
      />
      <View
        pointerEvents="none"
        style={[
          styles.backCard,
          styles.backRight,
          { backgroundColor: colors.surfaceSunken, borderColor: colors.borderStrong },
        ]}
      />
      <View
        style={[
          styles.card,
          compact && styles.cardCompact,
          { backgroundColor: colors.surfaceRaised, borderColor: colors.border },
        ]}
      >
        <View style={[styles.dashes, compact && styles.dashesCompact]}>
          {Array.from({ length: total }).map((_, i) => (
            <View
              key={i}
              style={[
                styles.dash,
                { backgroundColor: i + 1 <= step ? colors.azure : colors.surfaceSunken },
              ]}
            />
          ))}
        </View>
        <Text style={[styles.eyebrow, { color: colors.warning }]}>
          {eyebrow.toUpperCase()} {step} / {total}
        </Text>
        <WordCascade
          key={title}
          text={title}
          style={[styles.title, compact && styles.titleCompact, { color: colors.text }]}
        />
        {hint && !compact ? (
          <Text style={[styles.hint, { color: colors.textMuted }]}>{hint}</Text>
        ) : null}
        <ScrollView
          ref={scrollRef}
          style={[styles.scroll, compact && styles.scrollCompact]}
          contentContainerStyle={[
            styles.scrollContent,
            compact && styles.scrollContentCompact,
          ]}
          automaticallyAdjustKeyboardInsets
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      </View>
    </View>
  );
}

export function DeckReviewRow({ label, value }: { label: string; value: string }) {
  const { colors } = useKinetikTheme();
  return (
    <View style={[styles.reviewRow, { borderBottomColor: colors.border }]}>
      <Text style={[styles.reviewLabel, { color: colors.textMuted }]}>{label}</Text>
      <Text style={[styles.reviewValue, { color: colors.text }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { flex: 1, marginHorizontal: 20, marginTop: 6, marginBottom: 14 },
  stageCompact: { marginTop: 2, marginBottom: 8 },
  backCard: {
    position: "absolute",
    top: 10,
    left: 6,
    right: 6,
    bottom: 10,
    borderWidth: 1,
    borderRadius: 28,
  },
  backLeft: { transform: [{ rotate: "-3deg" }, { translateX: -6 }] },
  backRight: { transform: [{ rotate: "2.5deg" }, { translateX: 6 }] },
  card: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 14,
  },
  dashes: { flexDirection: "row", gap: 6, marginBottom: 14 },
  dashesCompact: { marginBottom: 8 },
  cardCompact: { paddingTop: 12, paddingBottom: 10 },
  dash: { flex: 1, height: 4, borderRadius: 2 },
  eyebrow: { fontSize: 11, fontWeight: "800", letterSpacing: 1.6 },
  title: { fontSize: 25, fontWeight: "800", letterSpacing: -0.5, marginTop: 6 },
  titleCompact: { fontSize: 20, marginTop: 3 },
  hint: { fontSize: 13.5, lineHeight: 19, marginTop: 5 },
  scroll: { flex: 1, marginTop: 16 },
  scrollCompact: { marginTop: 10 },
  scrollContent: { gap: 14, paddingBottom: 18 },
  // Extra tail room so chips/buttons can scroll clear of the keyboard.
  scrollContentCompact: { gap: 10, paddingBottom: 28 },
  reviewRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 16,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  reviewLabel: { fontSize: 13.5 },
  reviewValue: { fontSize: 14, fontWeight: "800", flexShrink: 1, textAlign: "right" },
});
