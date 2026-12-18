/**
 * File an Iddir claim — reimagination (inside MorphSheet in detail).
 * ChoiceCards type, GrowArea description, StatusButton + confetti on
 * real success. Payload unchanged: {type, description, evidence_ref}.
 * NOTE: evidence attach is the pre-existing placeholder (sets
 * "uploaded_file_ref"); there is no upload endpoint wired here.
 */
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { Camera01Icon, CheckmarkCircle02Icon } from "@hugeicons/core-free-icons";
import { apiFetch } from "../../api/client";
import { useKinetikTheme } from "../../lib/kinetik/tokens/theme";
import { ChoiceCards } from "../../components/kinetik/choice-cards";
import { ConfettiBurst } from "../../components/kinetik/confetti-burst";
import { GrowArea } from "../../components/kinetik/grow-area";
import { StatusButton, type ButtonStatus } from "../../components/kinetik/status-button";
import { useToast } from "../../components/mesob";
import { useT } from "../../i18n";

interface FileClaimFormProps {
  groupId: string;
  onFiled: (claimId: string) => void;
}

export function FileClaimForm({ groupId, onFiled }: FileClaimFormProps) {
  const t = useT();
  const toast = useToast();
  const { colors } = useKinetikTheme();
  const [type, setType] = useState("MEDICAL");
  const [description, setDescription] = useState("");
  const [evidenceRef, setEvidenceRef] = useState("");
  const [loading, setLoading] = useState(false);
  const [isUploaded, setIsUploaded] = useState(false);
  const [status, setStatus] = useState<ButtonStatus>("idle");
  const [burst, setBurst] = useState(0);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
  }, []);

  const handleUploadDummy = () => {
    setIsUploaded(true);
    setEvidenceRef("uploaded_file_ref");
  };

  const handleFile = async () => {
    if (loading || status === "success") return;
    if (!type || !description.trim()) {
      toast.show({
        title: t("groups.validation"),
        description: t("groups.claimDescRequired"),
        tone: "warning",
      });
      return;
    }
    setLoading(true);
    setStatus("loading");
    try {
      const res = await apiFetch<{ data: { claim_id: string; status: string } }>(
        `/iddir/groups/${groupId}/claims`,
        {
          method: "POST",
          body: JSON.stringify({ type, description, evidence_ref: evidenceRef }),
        }
      );
      setStatus("success");
      setBurst((b) => b + 1);
      // Hold the sheet open briefly so the confetti + success state are
      // actually seen before the detail screen takes over.
      closeTimer.current = setTimeout(() => onFiled(res.data.claim_id), 1100);
    } catch (e: any) {
      setStatus("error");
      toast.show({
        title: t("groups.failed"),
        description: e?.message || t("groups.claimFailedText"),
        tone: "danger",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <ConfettiBurst trigger={burst || undefined}>
      <View style={styles.wrap}>
        <Text style={[styles.label, { color: colors.textMuted }]}>{t("groups.claimType")}</Text>
        <ChoiceCards
          accessibilityLabel={t("groups.claimType")}
          value={type}
          onValueChange={setType}
          options={[
            { value: "MEDICAL", title: t("groups.medical") },
            { value: "FUNERAL", title: t("groups.funeral") },
            { value: "ACCIDENT", title: t("groups.accident") },
            { value: "OTHER", title: t("groups.other") },
          ]}
        />

        <GrowArea
          label={t("groups.description")}
          value={description}
          onChangeText={setDescription}
          placeholder={t("groups.claimDescPh")}
          minLines={4}
        />

        <Text style={[styles.label, { color: colors.textMuted }]}>{t("groups.evidence")}</Text>
        {isUploaded ? (
          <View style={[styles.uploaded, { backgroundColor: colors.surfaceSunken, borderColor: colors.border }]}>
            <HugeiconsIcon icon={CheckmarkCircle02Icon} size={22} color={colors.success} strokeWidth={1.8} />
            <Text style={[styles.uploadedText, { color: colors.text }]}>{t("groups.documentAttached")}</Text>
            <Pressable
              onPress={() => {
                setIsUploaded(false);
                setEvidenceRef("");
              }}
              accessibilityRole="button"
            >
              <Text style={[styles.removeText, { color: colors.danger }]}>{t("groups.remove")}</Text>
            </Pressable>
          </View>
        ) : (
          <Pressable
            onPress={handleUploadDummy}
            accessibilityRole="button"
            style={[styles.uploadBtn, { borderColor: colors.borderStrong, backgroundColor: colors.surface }]}
          >
            <HugeiconsIcon icon={Camera01Icon} size={22} color={colors.textMuted} strokeWidth={1.7} />
            <Text style={[styles.uploadText, { color: colors.textMuted }]}>{t("groups.attach")}</Text>
          </Pressable>
        )}

        <View style={styles.ctaWrap}>
          <StatusButton
            status={status}
            disabled={loading}
            successLabel={t("groups.claimFiled")}
            errorLabel={t("groups.retry")}
            onPress={handleFile}
          >
            {t("groups.submitClaim")}
          </StatusButton>
        </View>
      </View>
    </ConfettiBurst>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 14 },
  title: { fontSize: 20, fontWeight: "800", letterSpacing: -0.3 },
  sub: { fontSize: 13.5, lineHeight: 19 },
  label: { fontSize: 13, fontWeight: "700" },
  uploaded: {
    flexDirection: "row", alignItems: "center", gap: 12,
    borderWidth: 1, borderRadius: 16, padding: 14,
  },
  uploadedText: { flex: 1, fontSize: 14.5, fontWeight: "700" },
  removeText: { fontSize: 13.5, fontWeight: "800" },
  uploadBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10,
    borderWidth: 1, borderStyle: "dashed", borderRadius: 16, paddingVertical: 22,
  },
  uploadText: { fontSize: 13.5, fontWeight: "600" },
  ctaWrap: { alignItems: "center", marginTop: 4 },
});
