import { useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { InformationCircleIcon, SentIcon } from "@hugeicons/core-free-icons";
import { useKinetikTheme } from "../../../src/lib/kinetik/tokens/theme";
import { useT } from "../../../src/i18n";
import { Header, Screen } from "../../../src/components/mesob";
import { ChatThread, type ChatMessage } from "../../../src/components/kinetik/chat-thread";
import { SegmentBar } from "../../../src/components/kinetik/segment-bar";

const TOPICS = ["cash", "iqub", "pin"] as const;
type Topic = (typeof TOPICS)[number];

/**
 * Talk to a Mesob agent — Kinetik Chat Thread with three prefilled
 * customer-service conversations. Honest demo: sending appends the
 * message locally only; nothing is sent to a backend and no agent
 * reply is faked.
 */
export default function AgentChatScreen() {
  const t = useT();
  const { colors } = useKinetikTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [topic, setTopic] = useState<Topic>("cash");
  const [draft, setDraft] = useState("");
  const counter = useRef(0);
  const scrollRef = useRef<ScrollView>(null);

  const seed: Record<Topic, ChatMessage[]> = {
    cash: [
      { id: "cash-1", from: "me", text: t("auth.chatCashMe") },
      { id: "cash-2", from: "them", text: t("auth.chatCashAgent") },
      { id: "cash-3", from: "me", text: t("auth.chatCashMe2") },
    ],
    iqub: [
      { id: "iqub-1", from: "me", text: t("auth.chatIqubMe") },
      { id: "iqub-2", from: "them", text: t("auth.chatIqubAgent") },
      { id: "iqub-3", from: "me", text: t("auth.chatIqubMe2") },
    ],
    pin: [
      { id: "pin-1", from: "me", text: t("auth.chatPinMe") },
      { id: "pin-2", from: "them", text: t("auth.chatPinAgent") },
      { id: "pin-3", from: "me", text: t("auth.chatPinMe2") },
    ],
  };
  const [extra, setExtra] = useState<Record<Topic, ChatMessage[]>>({
    cash: [],
    iqub: [],
    pin: [],
  });

  const send = () => {
    const text = draft.trim();
    if (!text) return;
    counter.current += 1;
    const msg: ChatMessage = { id: `local-${counter.current}`, from: "me", text };
    setExtra((prev) => ({ ...prev, [topic]: [...prev[topic], msg] }));
    setDraft("");
    requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
  };

  return (
    <Screen scroll={false}>
      <Header title={t("auth.helpContactTitle")} onBack={() => router.back()} />
      <View style={[styles.demo, { backgroundColor: colors.azureSoft, borderColor: colors.border }]}>
        <HugeiconsIcon icon={InformationCircleIcon} size={18} color={colors.azure} strokeWidth={1.8} />
        <Text style={[styles.demoText, { color: colors.text }]}>{t("auth.chatDemo")}</Text>
      </View>
      <SegmentBar
        label={t("auth.helpContactTitle")}
        value={topic}
        onChange={(v) => setTopic(v as Topic)}
        options={[
          { value: "cash", label: t("auth.chatTopicCash") },
          { value: "iqub", label: t("auth.chatTopicIqub") },
          { value: "pin", label: t("auth.chatTopicPin") },
        ]}
      />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={insets.top + 64}
      >
        <ScrollView
          ref={scrollRef}
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingVertical: 16 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <ChatThread
            key={topic}
            name={t("auth.chatAgentName")}
            messages={[...seed[topic], ...extra[topic]]}
          />
        </ScrollView>
        <View
          style={[
            styles.composer,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              marginBottom: Math.max(insets.bottom, 12),
            },
          ]}
        >
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder={t("auth.chatPlaceholder")}
            placeholderTextColor={colors.textSubtle}
            multiline
            style={[styles.input, { color: colors.text }]}
            accessibilityLabel={t("auth.chatPlaceholder")}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("auth.chatSend")}
            accessibilityState={{ disabled: !draft.trim() }}
            disabled={!draft.trim()}
            onPress={send}
            style={({ pressed }) => [
              styles.sendBtn,
              {
                backgroundColor: colors.azure,
                opacity: draft.trim() ? (pressed ? 0.85 : 1) : 0.4,
              },
            ]}
          >
            <HugeiconsIcon icon={SentIcon} size={20} color={colors.onAzure} strokeWidth={1.8} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  demo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 14,
  },
  demoText: { flex: 1, flexShrink: 1, fontSize: 13, lineHeight: 18 },
  composer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 24,
    padding: 8,
    paddingLeft: 16,
  },
  input: { flex: 1, flexShrink: 1, fontSize: 16, lineHeight: 22, maxHeight: 110, paddingVertical: 8 },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
});
