/** Join Iqub by group id + join code — Kinetik Phase 2. Logic unchanged. */
import { useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "../../api/client";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { ConfettiBurst } from "../../components/kinetik/confetti-burst";
import { StatusButton, type ButtonStatus } from "../../components/kinetik/status-button";
import { Card, TAB_BAR_CLEARANCE, useToast } from "../../components/mesob";
import { useT } from "../../i18n";

interface JoinGroupFormProps {
  groupId?: string;
  onJoined: () => void;
}

export function JoinGroupForm({ groupId: initialGroupId = "", onJoined }: JoinGroupFormProps) {
  const t = useT();
  const toast = useToast();
  const { colors } = useKinetikTheme();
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
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.background }}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={[styles.title, { color: colors.text }]}>{t("groups.joinTitle")}</Text>
        <Text style={[styles.hint, { color: colors.textMuted }]}>{t("groups.joinHint")}</Text>
        <Card>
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
              { backgroundColor: colors.surfaceSunken, borderColor: colors.border, color: colors.text },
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
              { backgroundColor: colors.surfaceSunken, borderColor: colors.border, color: colors.text },
            ]}
          />
        </Card>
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
    </ConfettiBurst>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: TAB_BAR_CLEARANCE, gap: 14 },
  title: { fontSize: 22, fontWeight: "800", letterSpacing: -0.4 },
  hint: { fontSize: 13.5, lineHeight: 19 },
  label: { fontSize: 13, fontWeight: "700", marginBottom: 8, marginTop: 6 },
  input: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 16, minHeight: 56, fontSize: 14, marginBottom: 10 },
  codeInput: { fontSize: 20, letterSpacing: 4, textAlign: "center", fontWeight: "800" },
  ctaWrap: { alignItems: "center", marginTop: 6 },
});
