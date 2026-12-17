/**
 * Join Iqub by group id + join code — reimagination.
 * One deck-style card, single back (when the host provides onBack),
 * StatusButton + confetti on real success. Logic and payload unchanged,
 * including deep-link paste parsing.
 */
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";
import { apiFetch } from "../../api/client";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { ConfettiBurst } from "../../components/kinetik/confetti-burst";
import { StatusButton, type ButtonStatus } from "../../components/kinetik/status-button";
import { WordCascade } from "../../components/kinetik/word-cascade";
import { useToast } from "../../components/mesob";
import { useT } from "../../i18n";

interface JoinGroupFormProps {
  groupId?: string;
  onJoined: () => void;
  onBack?: () => void;
}

export function JoinGroupForm({ groupId: initialGroupId = "", onJoined, onBack }: JoinGroupFormProps) {
  const t = useT();
  const toast = useToast();
  const { colors } = useKinetikTheme();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const [groupId, setGroupId] = useState(initialGroupId);
  const [joinCode, setJoinCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<ButtonStatus>("idle");
  const [burst, setBurst] = useState(0);

  const handleGroupIdChange = (text: string) => {
    // Deep link paste: mesob-user://iqub/join?id=...&code=...
    if (text.includes("mesob-user://iqub/join")) {
      try {
        const urlMatch = text.match(/(mesob-user:\/\/iqub\/join\?[^\s]+)/);
        if (urlMatch && urlMatch[1]) {
          const queryString = urlMatch[1].split("?")[1];
          if (queryString) {
            const queryParams = new URLSearchParams(queryString);
            const id = queryParams.get("id");
            const code = queryParams.get("code");
            if (id) setGroupId(id);
            if (code) setJoinCode(code);
            return;
          }
        }
      } catch {
        // Fallback to standard change if parsing fails
      }
    }
    setGroupId(text);
  };

  const handleJoin = async () => {
    const gid = groupId.trim();
    const code = joinCode.trim();
    if (!gid) {
      toast.show({ title: t("groups.joinIdRequired"), description: t("groups.joinIdRequiredText"), tone: "warning" });
      return;
    }
    if (!code) {
      toast.show({ title: t("groups.joinCodeRequired"), description: t("groups.joinCodeRequiredText"), tone: "warning" });
      return;
    }
    setLoading(true);
    setStatus("loading");
    try {
      await apiFetch(`/iqub/groups/${gid}/members`, {
        method: "POST",
        body: JSON.stringify({ join_code: code }),
      });
      await queryClient.invalidateQueries({ queryKey: ["iqub-groups"] });
      await queryClient.invalidateQueries({ queryKey: ["iddir-groups"] });
      setStatus("success");
      setBurst((b) => b + 1);
      toast.show({ title: t("groups.joined"), description: t("groups.joinedText"), tone: "success" });
      onJoined();
    } catch (e: any) {
      setStatus("error");
      toast.show({ title: t("groups.joinFailed"), description: e?.message, tone: "danger" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <ConfettiBurst trigger={burst || undefined} style={{ flex: 1 }}>
      <View
        style={[
          styles.root,
          { backgroundColor: colors.background, paddingTop: insets.top + 10 },
        ]}
      >
        {onBack && (
          <View style={styles.backRow}>
            <Pressable
              onPress={onBack}
              accessibilityRole="button"
              accessibilityLabel={t("groups.back")}
              style={[styles.backBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <HugeiconsIcon icon={ArrowLeft01Icon} size={20} color={colors.text} strokeWidth={1.8} />
            </Pressable>
          </View>
        )}
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <WordCascade
            text={t("groups.joinTitle")}
            style={[styles.title, { color: colors.text }]}
          />
          <Text style={[styles.hint, { color: colors.textMuted }]}>{t("groups.joinHint")}</Text>

          <View style={styles.stage}>
            <View
              pointerEvents="none"
              style={[
                styles.backCard,
                { backgroundColor: colors.surfaceSunken, borderColor: colors.borderStrong },
              ]}
            />
            <View
              style={[
                styles.card,
                { backgroundColor: colors.surfaceRaised, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.label, { color: colors.textMuted }]}>{t("groups.groupId")}</Text>
              <TextInput
                value={groupId}
                onChangeText={handleGroupIdChange}
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                placeholderTextColor={colors.textSubtle}
                accessibilityLabel={t("groups.groupId")}
                style={[
                  styles.input,
                  { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text },
                ]}
              />
              <Text style={[styles.label, { color: colors.textMuted }]}>{t("groups.joinCode")}</Text>
              <TextInput
                value={joinCode}
                onChangeText={setJoinCode}
                autoCapitalize="characters"
                autoCorrect={false}
                placeholder="XXXXXXXX"
                placeholderTextColor={colors.textSubtle}
                accessibilityLabel={t("groups.joinCode")}
                style={[
                  styles.input,
                  styles.codeInput,
                  { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text },
                ]}
              />
            </View>
          </View>

          <View style={styles.ctaWrap}>
            <StatusButton
              status={status}
              disabled={loading}
              successLabel={t("groups.joined")}
              errorLabel={t("groups.retry")}
              onPress={handleJoin}
            >
              {t("groups.joinGroup")}
            </StatusButton>
          </View>
        </ScrollView>
      </View>
    </ConfettiBurst>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  backRow: { paddingHorizontal: 20, paddingBottom: 8 },
  backBtn: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  content: { paddingHorizontal: 20, paddingBottom: 128, gap: 12 },
  title: { fontSize: 26, fontWeight: "800", letterSpacing: -0.5 },
  hint: { fontSize: 13.5, lineHeight: 19 },
  stage: { marginTop: 8 },
  backCard: {
    position: "absolute",
    top: 8,
    left: 6,
    right: 6,
    bottom: -6,
    borderWidth: 1,
    borderRadius: 28,
    transform: [{ rotate: "-2deg" }],
  },
  card: { borderWidth: 1, borderRadius: 28, padding: 20, gap: 10 },
  label: { fontSize: 13, fontWeight: "700" },
  input: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 16, minHeight: 56, fontSize: 14 },
  codeInput: { fontSize: 20, letterSpacing: 4, textAlign: "center", fontWeight: "800" },
  ctaWrap: { alignItems: "center", marginTop: 14 },
});
