/** Iqub payout win — Kinetik Phase 2: PopDialog + ConfettiBurst. */
import { StyleSheet, Text, View } from "react-native";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { CrownIcon, SparklesIcon } from "@hugeicons/core-free-icons";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { ConfettiBurst } from "../../components/kinetik/confetti-burst";
import { PopDialog } from "../../components/kinetik/pop-dialog";
import { formatETB } from "../../components/mesob";
import { useT } from "../../i18n";

interface WinModalProps {
  visible: boolean;
  onClose: () => void;
  amountMinor: number;
  cycleNumber: number;
  rotationNumber: number;
}

export function WinModal({ visible, onClose, amountMinor, cycleNumber, rotationNumber }: WinModalProps) {
  const t = useT();
  const { colors } = useKinetikTheme();
  if (!visible) return null;
  return (
    <PopDialog
        visible={visible}
        onClose={onClose}
        title={t("groups.congrats")}
        message={t("groups.wonText", { cycle: cycleNumber, rotation: rotationNumber })}
        actions={[{ label: t("groups.awesome"), onPress: onClose, tone: "primary" }]}
      >
        <ConfettiBurst trigger="win">
        <View style={styles.body}>
          <View style={[styles.iconWrap, { backgroundColor: colors.azureSoft }]}>
            <HugeiconsIcon icon={CrownIcon} size={40} color={colors.warning} strokeWidth={1.6} />
            <HugeiconsIcon icon={SparklesIcon} size={18} color={colors.warning} strokeWidth={1.6} />
          </View>
          <Text style={[styles.label, { color: colors.textMuted }]}>{t("groups.totalPayout")}</Text>
          <Text style={[styles.amount, { color: colors.text }]}>
            ETB {formatETB(amountMinor, 0)}
          </Text>
          <Text style={[styles.fee, { color: colors.textMuted }]}>{t("groups.feeDeduction")}</Text>
        </View>
        </ConfettiBurst>
      </PopDialog>
  );
}

const styles = StyleSheet.create({
  body: { alignItems: "center", gap: 6, paddingVertical: 8 },
  iconWrap: {
    width: 84, height: 84, borderRadius: 42, alignItems: "center", justifyContent: "center",
    flexDirection: "row", gap: 2, marginBottom: 6,
  },
  label: { fontSize: 12, fontWeight: "700" },
  amount: { fontSize: 30, fontWeight: "800", letterSpacing: -0.5 },
  fee: { fontSize: 12 },
});
