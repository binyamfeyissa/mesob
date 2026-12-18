import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { HelpCircleIcon } from "@hugeicons/core-free-icons";
import { useKinetikTheme } from "../../../src/lib/kinetik/tokens/theme";
import { useT } from "../../../src/i18n";
import { Header, MesobRow, Screen } from "../../../src/components/mesob";
import { QuestionDeck } from "../../../src/components/kinetik/question-deck";
import { EmptyState } from "../../../src/components/kinetik/empty-state";

const FAQ_KEYS = ["Iqub", "Iddir", "Loan", "Agent", "Pin", "Send"] as const;

export default function HelpScreen() {
  const t = useT();
  const { colors } = useKinetikTheme();
  const router = useRouter();
  const [done, setDone] = useState(false);
  const [round, setRound] = useState(0);

  return (
    <Screen>
      <Header title={t("auth.helpTitle")} onBack={() => router.back()} />
      <Text style={[styles.subtitle, { color: colors.textMuted }]}>{t("auth.helpSub")}</Text>

      {done ? (
        <EmptyState
          title={t("auth.faqDoneTitle")}
          description={t("auth.faqDoneBody")}
          icon={<HugeiconsIcon icon={HelpCircleIcon} size={30} color={colors.azure} strokeWidth={1.7} />}
          action={{
            label: t("auth.faqRestart"),
            onPress: () => {
              setRound((r) => r + 1);
              setDone(false);
            },
          }}
          playKey={round}
        />
      ) : (
        <QuestionDeck
          questionLabel={t("common.question")}
          key={round}
          questions={FAQ_KEYS.map((k) => ({
            id: k,
            title: t(`auth.q${k}`),
            content: (
              <Text style={[styles.answer, { color: colors.textMuted }]}>
                {t(`auth.a${k}`)}
              </Text>
            ),
          }))}
          onComplete={() => setDone(true)}
          accent={colors.azure}
          nextLabel={t("auth.next")}
          finishLabel={t("auth.finish")}
          backLabel={t("auth.back")}
          style={styles.deck}
        />
      )}

      <View style={styles.contact}>
        <MesobRow
          icon={HelpCircleIcon}
          title={t("auth.helpContactTitle")}
          subtitle={t("auth.helpContactBody")}
          onPress={() => router.push("/agent-chat")}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  subtitle: { fontSize: 15, lineHeight: 22, marginBottom: 20 },
  deck: { marginHorizontal: 0 },
  answer: { fontSize: 16, lineHeight: 24, flexShrink: 1, flexWrap: "wrap" },
  contact: { marginTop: 24 },
});
