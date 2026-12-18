/**
 * Shared money-flow pieces (Kinetik): text field, honest unavailable
 * notice, and the confirm + PIN sheet body used by merchant/bill pay.
 * Pattern: MoneyField -> recipient -> confirm -> PinPad -> full-width pay.
 */
import type { ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { InformationCircleIcon } from "@hugeicons/core-free-icons";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { MoneyField } from "../../components/kinetik/money-field";
import { NoticeBar } from "../../components/kinetik/notice-bar";
import { type ButtonStatus } from "../../components/kinetik/status-button";
import { PinDots, PinPad, PrimaryActionButton, formatETB } from "../../components/mesob";
import { useT } from "../../i18n";

export function TextField({
  label, value, onChangeText, placeholder, hint, error, keyboardType, autoCapitalize,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  hint?: string;
  error?: string;
  keyboardType?: "default" | "number-pad" | "phone-pad";
  autoCapitalize?: "none" | "words" | "characters";
}) {
  const { colors } = useKinetikTheme();
  return (
    <View>
      <Text style={[styles.label, { color: colors.textMuted }]}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textSubtle}
        keyboardType={keyboardType ?? "default"}
        autoCapitalize={autoCapitalize ?? "none"}
        autoCorrect={false}
        accessibilityLabel={label}
        style={[styles.input, {
          backgroundColor: colors.surface, color: colors.text,
          borderColor: error ? colors.danger : colors.border,
        }]}
      />
      {error ? (
        <Text style={[styles.error, { color: colors.danger }]}>{error}</Text>
      ) : hint ? (
        <Text style={[styles.hint, { color: colors.textMuted }]}>{hint}</Text>
      ) : null}
    </View>
  );
}

/** Honest "not connected yet" notice — never a fake success path. */
export function UnavailableNotice({ title, text }: { title: string; text: string }) {
  const { colors } = useKinetikTheme();
  return (
    <View style={{ gap: 8 }}>
      <NoticeBar
        tone="neutral"
        messages={[{ text: title }]}
        leading={<HugeiconsIcon icon={InformationCircleIcon} size={18} color={colors.warning} strokeWidth={1.9} />}
      />
      <Text style={[styles.noticeText, { color: colors.textMuted }]}>{text}</Text>
    </View>
  );
}

export function PrimaryButton({
  label, onPress, disabled,
}: { label: string; onPress: () => void; disabled?: boolean }) {
  const { colors } = useKinetikTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      style={[styles.primary, { backgroundColor: colors.ember, opacity: disabled ? 0.45 : 1 }]}
    >
      <Text style={[styles.primaryText, { color: colors.onEmber }]}>{label}</Text>
    </Pressable>
  );
}

/** Step 1 body: amount + recipient field(s) + balance + continue. */
export function AmountStep({
  amountMinor, onAmountChange, balanceMinor, children, error, onContinue, canContinue,
}: {
  amountMinor: number;
  onAmountChange: (minor: number) => void;
  balanceMinor?: number;
  children: ReactNode;
  error?: string;
  onContinue: () => void;
  canContinue: boolean;
}) {
  const t = useT();
  const { colors } = useKinetikTheme();
  return (
    <View style={{ gap: 18 }}>
      <View>
        <Text style={[styles.label, { color: colors.textMuted }]}>{t("money.amount")}</Text>
        <MoneyField value={amountMinor} onChangeValue={onAmountChange}
          label={t("money.amountLabel")} currency="ETB " />
        {balanceMinor != null ? (
          <Text style={[styles.hint, { color: colors.textMuted }]}>
            {t("money.available", { amount: formatETB(balanceMinor) })}
          </Text>
        ) : null}
        {error ? <Text style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}
      </View>
      {children}
      <PrimaryButton label={t("money.continue")} onPress={onContinue} disabled={!canContinue} />
    </View>
  );
}

/** Step 2 (sheet): confirm rows + PIN dots/pad + full-width confirm. */
export function ConfirmPinSheet({
  title, rows, pin, onPinChange, pinError, status, confirmLabel, onConfirm, onBack,
}: {
  title: string;
  rows: { label: string; value: string }[];
  pin: string;
  onPinChange: (pin: string) => void;
  pinError?: string;
  status: ButtonStatus;
  confirmLabel: string;
  onConfirm: () => void;
  onBack: () => void;
}) {
  const t = useT();
  const { colors } = useKinetikTheme();
  const busy = status === "loading";
  return (
    <ScrollView contentContainerStyle={styles.sheetContent} showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled">
      <Text style={[styles.sheetTitle, { color: colors.text }]}>{title}</Text>
      <View style={[styles.rows, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        {rows.map((r, i) => (
          <View key={r.label} style={[styles.row, i > 0 && { borderTopWidth: 1, borderTopColor: colors.border }]}>
            <Text style={[styles.rowLabel, { color: colors.textMuted }]}>{r.label}</Text>
            <Text style={[styles.rowValue, { color: colors.text }]} numberOfLines={1}>{r.value}</Text>
          </View>
        ))}
      </View>
      <Text style={[styles.hint, { color: colors.textMuted }]}>{t("money.feeNote")}</Text>

      <Text style={[styles.pinTitle, { color: colors.text }]}>{t("money.enterPin")}</Text>
      <Text style={[styles.pinHint, { color: colors.textMuted }]}>{t("money.pinHint")}</Text>
      <PinDots length={6} filled={pin.length} error={!!pinError} shakeKey={pinError} />
      <Text
        style={[styles.pinError, { color: colors.danger }]}
        accessibilityLiveRegion="polite"
      >
        {pinError ?? " "}
      </Text>
      <PinPad
        disabled={busy || status === "success"}
        deleteLabel={t("money.deleteDigit")}
        onDigit={(d) => onPinChange(pin.length < 6 ? pin + d : pin)}
        onDelete={() => onPinChange(pin.slice(0, -1))}
      />
      <PrimaryActionButton
        label={status === "success" ? t("money.done") : confirmLabel}
        onPress={onConfirm}
        disabled={pin.length < 4 || status === "success"}
        loading={busy}
        style={{ marginTop: 20 }}
      />
      <Pressable onPress={onBack} disabled={busy} accessibilityRole="button"
        accessibilityLabel={t("money.back")} hitSlop={8} style={styles.backBtn}>
        <Text style={[styles.backText, { color: colors.azure }]}>{t("money.back")}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 13, fontWeight: "700", marginBottom: 8 },
  input: {
    borderWidth: 1, borderRadius: 16, paddingHorizontal: 14, minHeight: 56,
    fontSize: 16, fontWeight: "600",
  },
  hint: { fontSize: 12.5, marginTop: 6 },
  error: { fontSize: 12.5, marginTop: 6, fontWeight: "600" },
  noticeText: { fontSize: 13.5, lineHeight: 19 },
  primary: { borderRadius: 16, paddingVertical: 16, alignItems: "center" },
  primaryText: { fontSize: 16, fontWeight: "800" },
  sheetContent: { paddingHorizontal: 20, paddingBottom: 36, gap: 10 },
  sheetTitle: { fontSize: 20, fontWeight: "800", letterSpacing: -0.3, marginBottom: 4 },
  rows: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 14 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 16, paddingVertical: 13 },
  rowLabel: { fontSize: 13.5, fontWeight: "600" },
  rowValue: { fontSize: 15, fontWeight: "800", flexShrink: 1, textAlign: "right" },
  pinTitle: { fontSize: 17, fontWeight: "800", textAlign: "center", marginTop: 16 },
  pinHint: { fontSize: 12.5, textAlign: "center", marginTop: 4, marginBottom: 18 },
  pinError: {
    fontSize: 13, fontWeight: "600", textAlign: "center",
    minHeight: 18, marginTop: 12, marginBottom: 16,
  },
  backBtn: { alignSelf: "center", paddingVertical: 12, paddingHorizontal: 20 },
  backText: { fontSize: 14.5, fontWeight: "700" },
});
