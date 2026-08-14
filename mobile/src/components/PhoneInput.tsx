import { View, Text, TextInput, StyleSheet } from "react-native";
import { colors, spacing, radius, typography } from "../theme/tokens";

interface PhoneInputProps {
  value: string; // local digits e.g. "911223344"
  onChangeText: (localDigits: string) => void;
  label?: string;
  placeholder?: string;
  autoFocus?: boolean;
  accessibilityLabel?: string;
}

/**
 * Sanitizes phone input text to extract local 9 digits for Ethiopia (+251).
 */
export function sanitizeEthiopianPhone(input: string): string {
  let cleaned = input.replace(/[^\d]/g, "");
  if (cleaned.startsWith("251")) {
    cleaned = cleaned.substring(3);
  }
  if (cleaned.startsWith("0")) {
    cleaned = cleaned.substring(1);
  }
  return cleaned.slice(0, 9);
}

/**
 * Converts local digits to full MSISDN format +2519XXXXXXXX.
 */
export function toFullMsisdn(localDigits: string): string {
  const cleaned = sanitizeEthiopianPhone(localDigits);
  return cleaned ? `+251${cleaned}` : "";
}

export function PhoneInput({
  value,
  onChangeText,
  label,
  placeholder = "911 223 344",
  autoFocus = false,
  accessibilityLabel = "Phone Number",
}: PhoneInputProps) {
  const handleChange = (text: string) => {
    const cleaned = sanitizeEthiopianPhone(text);
    onChangeText(cleaned);
  };

  return (
    <View style={styles.wrapper}>
      {label && <Text style={styles.label}>{label}</Text>}
      <View style={styles.inputContainer}>
        <View style={styles.prefixBadge}>
          <Text style={styles.flag}>🇪🇹</Text>
          <Text style={styles.prefixText}>+251</Text>
        </View>
        <TextInput
          style={styles.input}
          value={value}
          onChangeText={handleChange}
          keyboardType="phone-pad"
          placeholder={placeholder}
          placeholderTextColor="#94A3B8"
          autoCapitalize="none"
          autoFocus={autoFocus}
          maxLength={11}
          accessibilityLabel={accessibilityLabel}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: spacing.sm,
  },
  label: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.7,
    color: "#64748B",
    marginBottom: 6,
  },
  inputContainer: {
    height: 50,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: "#DDE4EC",
    backgroundColor: "#F8FAFC",
    flexDirection: "row",
    alignItems: "center",
    overflow: "hidden",
  },
  prefixBadge: {
    paddingHorizontal: 12,
    height: "100%",
    backgroundColor: "#EFF6FF",
    borderRightWidth: 1,
    borderRightColor: "#DDE4EC",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  flag: {
    fontSize: 14,
  },
  prefixText: {
    fontSize: 14,
    fontWeight: "800",
    color: "#173B8F",
  },
  input: {
    flex: 1,
    height: "100%",
    paddingHorizontal: 12,
    fontSize: 15,
    fontWeight: "600",
    color: "#111827",
  },
});
