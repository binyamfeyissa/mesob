/**
 * Send & withdraw — Kinetik redesign.
 * Endpoint audit: there is NO POST /payments/p2p and no user withdraw
 * endpoint (agent cash-out is agent-only), so send + Telebirr/CBE
 * withdraw are honest unavailable states. The agent QR path is real:
 * the agent scans the user's phone QR and runs cash-out on their side.
 */
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import QRCode from "react-native-qrcode-svg";
import { QrCodeIcon, SentIcon, SmartPhone01Icon, Building01Icon } from "@hugeicons/core-free-icons";
import { useAuthStore } from "../../../../src/lib/authStore";
import { useNav } from "../navigation/NavContext";
import { useKinetikTheme } from "../../../../src/lib/kinetik/tokens/theme";
import { MorphSheet } from "../../../../src/components/kinetik/morph-sheet";
import { Header, MesobRow, Screen, SectionTitle } from "../../../../src/components/mesob";
import { BalanceCard } from "../../../../src/features/wallet/BalanceCard";
import { P2PForm } from "../../../../src/features/payments/P2PForm";
import { PrimaryButton, UnavailableNotice } from "../../../../src/features/payments/PaymentFlow";
import { useT } from "../../../../src/i18n";

type Channel = "send" | "telebirr" | "cbe" | "agent" | null;

export function SendMoneyScreen() {
  const t = useT();
  const { colors } = useKinetikTheme();
  const { goBack } = useNav();
  const user = useAuthStore((s) => s.user);
  const [channel, setChannel] = useState<Channel>(null);

  const sheetTitle =
    channel === "send" ? t("money.send")
    : channel === "agent" ? t("money.agentQrTitle")
    : t("money.withdraw");

  return (
    <MorphSheet
      open={channel != null}
      onOpenChange={(open) => { if (!open) setChannel(null); }}
      snapPoints={[0.72, 0.94]}
      accessibilityLabel={sheetTitle}
      sheet={
        <View style={styles.sheetContent}>
          <Text style={[styles.sheetTitle, { color: colors.text }]}>{sheetTitle}</Text>
          {channel === "send" ? (
            <P2PForm />
          ) : channel === "agent" ? (
            <View style={{ alignItems: "center", gap: 14, paddingVertical: 8 }}>
              <Text style={[styles.sheetText, { color: colors.textMuted, textAlign: "center" }]}>
                {t("money.agentQrSub")}
              </Text>
              <View style={[styles.qrWrap, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}>
                <QRCode
                  value={user?.msisdn || user?.walletAccountId || ""}
                  size={200}
                  color={colors.text}
                  backgroundColor={colors.surfaceRaised}
                />
              </View>
              <Text style={[styles.phoneLabel, { color: colors.textMuted }]}>{t("money.yourPhone")}</Text>
              <Text style={[styles.phone, { color: colors.text }]}>{user?.msisdn || "—"}</Text>
              <View style={{ alignSelf: "stretch" }}>
                <PrimaryButton label={t("money.done")} onPress={() => setChannel(null)} />
              </View>
            </View>
          ) : (
            <View style={{ gap: 18 }}>
              <UnavailableNotice
                title={t("money.withdrawUnavailableTitle")}
                text={t("money.withdrawUnavailable")}
              />
              <PrimaryButton label={t("money.agentWithdraw")} onPress={() => setChannel("agent")} />
            </View>
          )}
        </View>
      }
    >
      <Screen>
        <Header title={t("money.sendWithdraw")} subtitle={t("money.withdrawSub")} onBack={goBack} />
        <BalanceCard />

        <SectionTitle title={t("money.send")} />
        <MesobRow icon={SentIcon} title={t("money.send")} subtitle={t("money.sendSub")}
          onPress={() => setChannel("send")} />

        <SectionTitle title={t("money.withdraw")} />
        <View style={{ gap: 10 }}>
          <MesobRow icon={QrCodeIcon} title={t("money.agentWithdraw")}
            subtitle={t("money.agentWithdrawSub")} onPress={() => setChannel("agent")} />
          <MesobRow icon={SmartPhone01Icon} title="Telebirr" subtitle={t("money.withdrawUnavailableTitle")}
            onPress={() => setChannel("telebirr")} />
          <MesobRow icon={Building01Icon} title="CBE" subtitle={t("money.withdrawUnavailableTitle")}
            onPress={() => setChannel("cbe")} />
        </View>
      </Screen>
    </MorphSheet>
  );
}

const styles = StyleSheet.create({
  sheetContent: { paddingHorizontal: 20, paddingBottom: 36, gap: 14 },
  sheetTitle: { fontSize: 20, fontWeight: "800", letterSpacing: -0.3 },
  sheetText: { fontSize: 14, lineHeight: 20 },
  qrWrap: { borderWidth: 1, borderRadius: 24, padding: 18 },
  phoneLabel: { fontSize: 13, fontWeight: "700" },
  phone: { fontSize: 24, fontWeight: "800", letterSpacing: 1 },
});
